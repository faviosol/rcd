<#
.SYNOPSIS
Recolecta exclusivamente el adaptador 192.168.56.1 y una VM nombrada.
.DESCRIPTION
Compatible con Windows PowerShell 5.1. Emite rcd.discovery/v1 por stdout.
No guarda archivos. -Help y -Plan no consultan infraestructura.
.EXAMPLE
.\recolectar-windows.ps1 -Collect -VMName 'laboratorio rcd'
#>
[CmdletBinding()]
param(
    [switch]$Collect,
    [string]$VMName,
    [switch]$Plan,
    [switch]$Help
)

function Invoke-RcdWindowsCommand {
    param([string]$Command, [string[]]$Arguments)

    # La lista cerrada evita ejecutar comandos arbitrarios desde este ejecutor.
    if ($Command -notin @('Get-NetIPAddress', 'Get-NetAdapter', 'VBoxManage')) {
        return @{ ExitCode = 1; Unavailable = $false; Output = @() }
    }
    try {
        $resolved = Get-Command -Name $Command -ErrorAction Stop
    } catch {
        return @{ ExitCode = 1; Unavailable = $true; Output = @() }
    }

    try {
        switch ($Command) {
            'Get-NetIPAddress' {
                $output = @(& $resolved -AddressFamily IPv4 -IPAddress '192.168.56.1' -ErrorAction Stop)
            }
            'Get-NetAdapter' {
                $output = @(& $resolved -InterfaceIndex ([int]$Arguments[1]) -ErrorAction Stop)
            }
            'VBoxManage' {
                $output = @(& $resolved @Arguments 2>$null)
                if ($LASTEXITCODE -ne 0) {
                    return @{ ExitCode = 1; Unavailable = $false; Output = @() }
                }
            }
        }
        return @{ ExitCode = 0; Unavailable = $false; Output = $output }
    } catch {
        # Nunca publicar mensajes de excepciones, stderr ni resultados parciales.
        return @{ ExitCode = 1; Unavailable = $false; Output = @() }
    }
}

function New-RcdWindowsObservation {
    param([string]$ObservedAt, [string[]]$Command)
    return [ordered]@{
        status = 'unavailable'
        observedAt = $ObservedAt
        command = @($Command)
        data = $null
    }
}

function Set-RcdWindowsFailure {
    param($Observation, [string]$Code, [switch]$Unavailable)
    $Observation.status = 'error'
    if ($Unavailable) { $Observation.status = 'unavailable' }
    $Observation.data = $null
    $Observation.error = $Code
}

function Invoke-RcdWindowsDiscovery {
    [CmdletBinding()]
    param(
        [switch]$Collect,
        [string]$VMName,
        [scriptblock]$Runner = ${function:Invoke-RcdWindowsCommand},
        [ValidateSet('collection', 'fixture')]
        [string]$ProvenanceKind = 'collection'
    )

    $observedAt = [DateTime]::UtcNow.ToString('o')
    $adapterCommand = @('Get-NetIPAddress', '-AddressFamily', 'IPv4', '-IPAddress', '192.168.56.1')
    $vboxCommand = @('VBoxManage', 'showvminfo', $VMName, '--machinereadable')
    $adaptersObservation = New-RcdWindowsObservation -ObservedAt $observedAt -Command $adapterCommand
    $vboxObservation = New-RcdWindowsObservation -ObservedAt $observedAt -Command $vboxCommand
    $result = [ordered]@{
        schemaVersion = 'rcd.discovery/v1'
        platform = 'windows'
        observedAt = $observedAt
        scope = @{ project = 'rcd-http' }
        provenance = @{ kind = $ProvenanceKind; collector = 'recolectar-windows.ps1' }
        observations = [ordered]@{ adapters = $adaptersObservation; virtualbox = $vboxObservation }
    }

    $guardCode = $null
    if (-not $Collect) { $guardCode = 'COLLECTION_NOT_AUTHORIZED' }
    elseif ([string]::IsNullOrWhiteSpace($VMName)) { $guardCode = 'VM_NAME_REQUIRED' }
    if ($guardCode) {
        Set-RcdWindowsFailure $adaptersObservation $guardCode -Unavailable
        Set-RcdWindowsFailure $vboxObservation $guardCode -Unavailable
        return $result
    }

    try {
        $ipResult = & $Runner 'Get-NetIPAddress' @('-AddressFamily', 'IPv4', '-IPAddress', '192.168.56.1')
        if ($null -eq $ipResult -or $ipResult.ExitCode -ne 0) {
            Set-RcdWindowsFailure $adaptersObservation 'ADAPTER_QUERY_FAILED' -Unavailable:([bool]$ipResult.Unavailable)
        } else {
            $selected = @($ipResult.Output | Where-Object { $_.IPAddress -eq '192.168.56.1' })
            if ($selected.Count -eq 0) {
                Set-RcdWindowsFailure $adaptersObservation 'LAB_ADAPTER_NOT_FOUND' -Unavailable
            } else {
                $projected = @()
                foreach ($group in @($selected | Group-Object -Property InterfaceIndex)) {
                    $interfaceIndex = [int]$group.Name
                    $adapterResult = & $Runner 'Get-NetAdapter' @('-InterfaceIndex', [string]$interfaceIndex)
                    if ($null -eq $adapterResult -or $adapterResult.ExitCode -ne 0) {
                        Set-RcdWindowsFailure $adaptersObservation 'ADAPTER_QUERY_FAILED' -Unavailable:([bool]$adapterResult.Unavailable)
                        break
                    }
                    $matching = @($adapterResult.Output | Where-Object { $_.InterfaceIndex -eq $interfaceIndex })
                    if ($matching.Count -ne 1) {
                        Set-RcdWindowsFailure $adaptersObservation 'LAB_ADAPTER_NOT_FOUND' -Unavailable
                        break
                    }
                    $addresses = @($group.Group | ForEach-Object {
                        @{ address = [string]$_.IPAddress; prefixLength = [int]$_.PrefixLength }
                    })
                    $projected += @{
                        name = [string]$matching[0].Name
                        interfaceIndex = $interfaceIndex
                        status = [string]$matching[0].Status
                        addresses = $addresses
                    }
                }
                if (-not $adaptersObservation.Contains('error')) {
                    $adaptersObservation.status = 'ok'
                    $adaptersObservation.data = @($projected)
                }
            }
        }
    } catch {
        Set-RcdWindowsFailure $adaptersObservation 'ADAPTER_QUERY_FAILED'
    }

    try {
        $vboxResult = & $Runner 'VBoxManage' @('showvminfo', $VMName, '--machinereadable')
        if ($null -eq $vboxResult -or $vboxResult.ExitCode -ne 0) {
            Set-RcdWindowsFailure $vboxObservation 'VIRTUALBOX_QUERY_FAILED' -Unavailable:([bool]$vboxResult.Unavailable)
        } else {
            # Proyectar solo claves de NIC; el resto de showvminfo se descarta.
            $fields = @{}
            foreach ($line in @($vboxResult.Output)) {
                if ([string]$line -match '^(nic|hostonlyadapter|nat-network)([1-8])="([^"\r\n]*)"$') {
                    $fields[$matches[1] + $matches[2]] = $matches[3]
                }
            }
            $nics = @()
            foreach ($slot in 1..8) {
                $key = 'nic' + $slot
                if (-not $fields.ContainsKey($key)) { continue }
                $mode = ([string]$fields[$key]).ToLowerInvariant()
                if ($mode -notin @('none', 'null', 'nat', 'hostonly', 'natnetwork', 'bridged', 'intnet', 'generic', 'hostonlynet', 'cloud')) {
                    throw 'Modo de NIC no reconocido.'
                }
                $nic = [ordered]@{ slot = $slot; mode = $mode }
                if ($mode -eq 'hostonly' -and $fields.ContainsKey('hostonlyadapter' + $slot)) {
                    $nic.hostOnlyAdapter = $fields['hostonlyadapter' + $slot]
                }
                if ($mode -eq 'natnetwork' -and $fields.ContainsKey('nat-network' + $slot)) {
                    $nic.natNetwork = $fields['nat-network' + $slot]
                }
                $nics += $nic
            }
            if ($nics.Count -eq 0) { throw 'No hay datos de NIC verificables.' }
            $vboxObservation.status = 'ok'
            $vboxObservation.data = @{ vmName = $VMName; nics = @($nics) }
        }
    } catch {
        Set-RcdWindowsFailure $vboxObservation 'VIRTUALBOX_QUERY_FAILED'
    }
    return $result
}

# Importar funciones mediante dot-source nunca inicia una recolección.
if ($MyInvocation.InvocationName -ne '.') {
    if ($Help -or (-not $Collect -and -not $Plan)) {
        Write-Output 'Uso: .\recolectar-windows.ps1 -Collect -VMName <nombre exacto>'
        Write-Output 'Plan sin consultas: .\recolectar-windows.ps1 -Plan [-VMName <nombre exacto>]'
        Write-Output 'Solo lectura. JSON por stdout. No se enumeran otras VM ni se guardan archivos.'
    } elseif ($Plan) {
        $plannedVMName = '<VMName requerido>'
        if (-not [string]::IsNullOrWhiteSpace($VMName)) { $plannedVMName = $VMName }
        [ordered]@{
            kind = 'plan'
            commands = @(
                @('Get-NetIPAddress', '-AddressFamily', 'IPv4', '-IPAddress', '192.168.56.1'),
                @('Get-NetAdapter', '-InterfaceIndex', '<indice coincidente>'),
                @('VBoxManage', 'showvminfo', $plannedVMName, '--machinereadable')
            )
        } | ConvertTo-Json -Depth 5
    } else {
        Invoke-RcdWindowsDiscovery -Collect -VMName $VMName | ConvertTo-Json -Depth 12
    }
}
