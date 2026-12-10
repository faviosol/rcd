# Pruebas deterministas: solo comandos simulados, sin Pester ni infraestructura.
$ErrorActionPreference = 'Stop'
$collectorPath = Join-Path (Split-Path $PSScriptRoot -Parent) 'recolectar-windows.ps1'
if (-not (Test-Path -LiteralPath $collectorPath)) {
    throw 'RED: falta el recolector Windows.'
}
$importOutput = @(. $collectorPath)
if ($importOutput.Count -ne 0) { throw 'Importar el recolector no debe producir salida.' }

function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) { throw $Message }
}

function Reset-Fake {
    $script:FakeCalls = New-Object System.Collections.ArrayList
    $script:FakeFailure = ''
    $script:FakeMissing = ''
    $script:FakeNonZero = ''
    $script:FakeEmpty = ''
}

$fakeRunner = {
    param([string]$Command, [string[]]$Arguments)
    [void]$script:FakeCalls.Add(@{ Command = $Command; Arguments = @($Arguments) })
    if ($script:FakeMissing -eq $Command) {
        return @{ ExitCode = 1; Unavailable = $true; Output = @('SECRETO_HERRAMIENTA') }
    }
    if ($script:FakeFailure -eq $Command) {
        throw 'SECRETO_ERROR_NO_PUBLICAR'
    }
    if ($script:FakeNonZero -eq $Command) {
        return @{ ExitCode = 2; Output = @('SECRETO_SALIDA_PARCIAL') }
    }
    if ($script:FakeEmpty -eq $Command) {
        return @{ ExitCode = 0; Output = @() }
    }
    switch ($Command) {
        'Get-NetIPAddress' {
            return @{ ExitCode = 0; Output = @(
                [pscustomobject]@{ IPAddress = '192.168.56.1'; PrefixLength = 24; InterfaceAlias = 'Host-Only'; InterfaceIndex = 7; Secret = 'SECRETO_ADAPTADOR' },
                [pscustomobject]@{ IPAddress = '10.20.30.1'; PrefixLength = 8; InterfaceAlias = 'Ajeno'; InterfaceIndex = 9 }
            ) }
        }
        'Get-NetAdapter' {
            return @{ ExitCode = 0; Output = @(
                [pscustomobject]@{ Name = 'Host-Only'; InterfaceIndex = 7; Status = 'Up'; MacAddress = 'SECRETO_MAC' },
                [pscustomobject]@{ Name = 'Ajeno'; InterfaceIndex = 9; Status = 'Up' }
            ) }
        }
        'VBoxManage' {
            return @{ ExitCode = 0; Output = @(
                'name="laboratorio rcd"', 'UUID="SECRETO_UUID"',
                'nic1="nat"', 'natnet1="10.0.2.0/24"',
                'nic2="hostonly"', 'hostonlyadapter2="VirtualBox Host-Only Ethernet Adapter"',
                'nic3="none"', 'nic4="natnetwork"', 'nat-network4="Laboratorio NAT"',
                'hostonlyadapter1="NO_CORRESPONDE"', 'nat-network2="NO_CORRESPONDE"',
                'SATA-0-0="SECRETO_DISCO"', 'vrdepassword="SECRETO_VRDE"',
                'SharedFolderPathMachineMapping1="SECRETO_CARPETA"', 'env="SECRETO_ENV"'
            ) }
        }
        default { throw 'Comando inesperado en la prueba.' }
    }
}

Reset-Fake
$result = Invoke-RcdWindowsDiscovery -Collect -VMName 'laboratorio rcd' -Runner $fakeRunner -ProvenanceKind fixture
Assert-True ($result.schemaVersion -eq 'rcd.discovery/v1') 'Contrato incorrecto.'
Assert-True ($result.platform -eq 'windows') 'Plataforma incorrecta.'
Assert-True ($result.provenance.kind -eq 'fixture') 'Debe rotular datos simulados.'
Assert-True ($result.scope.project -eq 'rcd-http') 'Alcance incorrecto.'
Assert-True ($result.observedAt -match 'Z$') 'La fecha debe ser UTC.'
$adapters = @($result.observations.adapters.data)
Assert-True ($result.observations.adapters.status -eq 'ok') 'Falló la proyección de adaptadores.'
Assert-True ($adapters.Count -eq 1) 'Debe conservar solo el adaptador del laboratorio.'
Assert-True ($adapters[0].interfaceIndex -eq 7) 'Índice incorrecto.'
Assert-True ($adapters[0].status -eq 'Up') 'Estado incorrecto.'
Assert-True ($adapters[0].addresses[0].address -eq '192.168.56.1') 'Dirección incorrecta.'
Assert-True ($adapters[0].addresses[0].prefixLength -eq 24) 'Prefijo incorrecto.'
$ipCall = $script:FakeCalls[0]
Assert-True (($ipCall.Arguments -join ' ') -eq '-AddressFamily IPv4 -IPAddress 192.168.56.1') 'La consulta debe filtrar antes de leer adaptadores.'
Assert-True (($script:FakeCalls[1].Arguments -join ' ') -eq '-InterfaceIndex 7') 'La segunda consulta debe usar el índice seleccionado.'
$vboxCalls = @($script:FakeCalls | Where-Object { $_.Command -eq 'VBoxManage' })
Assert-True ($vboxCalls.Count -eq 1) 'Solo se permite consultar una VM.'
Assert-True (($vboxCalls[0].Arguments -join '|') -eq 'showvminfo|laboratorio rcd|--machinereadable') 'Consulta VirtualBox fuera de alcance.'
$vbox = $result.observations.virtualbox.data
Assert-True ($vbox.vmName -eq 'laboratorio rcd') 'Debe conservar el nombre explícito.'
Assert-True (@($vbox.nics).Count -eq 4) 'Debe proyectar las NIC declaradas.'
Assert-True ($vbox.nics[0].mode -eq 'nat') 'El modo debe estar en minúsculas.'
Assert-True ($vbox.nics[1].hostOnlyAdapter -eq 'VirtualBox Host-Only Ethernet Adapter') 'Falta el adaptador Host-Only.'
Assert-True ($vbox.nics[3].natNetwork -eq 'Laboratorio NAT') 'Falta la red NAT.'
$json = $result | ConvertTo-Json -Depth 12 -Compress
Assert-True ($json -notmatch 'SECRETO|NO_CORRESPONDE|Ajeno|10.20.30.1|UUID|SATA|vrde|SharedFolder|MacAddress') 'La salida expone datos fuera de alcance.'
foreach ($observation in @($result.observations.adapters, $result.observations.virtualbox)) {
    Assert-True (@($observation.command).Count -gt 0) 'Falta el comando de procedencia.'
    Assert-True ($observation.observedAt -eq $result.observedAt) 'Fecha de observación incoherente.'
}

foreach ($guard in @('authorization', 'vmname')) {
    Reset-Fake
    if ($guard -eq 'authorization') {
        $result = Invoke-RcdWindowsDiscovery -VMName 'laboratorio rcd' -Runner $fakeRunner -ProvenanceKind fixture
        $expectedError = 'COLLECTION_NOT_AUTHORIZED'
    } else {
        $result = Invoke-RcdWindowsDiscovery -Collect -Runner $fakeRunner -ProvenanceKind fixture
        $expectedError = 'VM_NAME_REQUIRED'
    }
    Assert-True ($script:FakeCalls.Count -eq 0) 'Una guarda no debe ejecutar comandos.'
    foreach ($observation in @($result.observations.adapters, $result.observations.virtualbox)) {
        Assert-True ($observation.status -eq 'unavailable') 'La guarda no debe inventar estados.'
        Assert-True ($observation.error -eq $expectedError) 'Código de guarda incorrecto.'
        Assert-True ($null -eq $observation.data) 'Una guarda no debe publicar datos.'
    }
}

foreach ($command in @('Get-NetIPAddress', 'Get-NetAdapter', 'VBoxManage')) {
    foreach ($failureKind in @('failure', 'missing', 'nonzero', 'empty')) {
        Reset-Fake
        switch ($failureKind) {
            'failure' { $script:FakeFailure = $command }
            'missing' { $script:FakeMissing = $command }
            'nonzero' { $script:FakeNonZero = $command }
            'empty' { $script:FakeEmpty = $command }
        }
        $result = Invoke-RcdWindowsDiscovery -Collect -VMName 'laboratorio rcd' -Runner $fakeRunner -ProvenanceKind fixture
        $observationName = 'adapters'
        $unaffectedName = 'virtualbox'
        if ($command -eq 'VBoxManage') { $observationName = 'virtualbox'; $unaffectedName = 'adapters' }
        $observation = $result.observations[$observationName]
        $expectedStatus = 'error'
        if ($failureKind -eq 'missing') { $expectedStatus = 'unavailable' }
        if ($failureKind -eq 'empty' -and $command -ne 'VBoxManage') { $expectedStatus = 'unavailable' }
        Assert-True ($observation.status -eq $expectedStatus) 'Estado de fallo incorrecto.'
        Assert-True ($null -eq $observation.data) 'Un fallo no debe inventar datos.'
        Assert-True ($result.observations[$unaffectedName].status -eq 'ok') 'Debe conservar observaciones independientes.'
        Assert-True (($result | ConvertTo-Json -Depth 12 -Compress) -notmatch 'SECRETO') 'El fallo filtró información.'
    }
}

$helpOutput = (& $collectorPath -Help) -join "`n"
Assert-True ($helpOutput -match '-Collect' -and $helpOutput -match '-VMName') 'La ayuda debe describir las guardas.'
$planResult = (& $collectorPath -Plan -VMName 'laboratorio rcd') | ConvertFrom-Json
Assert-True ($planResult.kind -eq 'plan') 'El plan debe ser explícitamente informativo.'
Assert-True ($planResult.commands[2][2] -eq 'laboratorio rcd') 'El plan debe conservar la VM solicitada.'
Write-Output 'GREEN: pruebas Windows/VirtualBox correctas; solo comandos simulados.'
