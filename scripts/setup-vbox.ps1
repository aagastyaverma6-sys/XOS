# Creates and configures the XOSProto1 64-bit VirtualBox VM
param(
    [string]$VmName = "XOSProto1",
    [string]$IsoPath = "$PSScriptRoot\..\out\XOSProto1-Proto1-x86_64.iso",
    [int]$MemoryMB = 4096,
    [int]$Cpus = 2,
    [int]$DiskMB = 20480
)

$VBoxManage = "C:\Program Files\Oracle\VirtualBox\VBoxManage.exe"
if (-not (Test-Path $VBoxManage)) {
    Write-Error "VBoxManage.exe not found at $VBoxManage"
    exit 1
}

$VmDir = "$env:USERPROFILE\VirtualBox VMs\$VmName"
$VdiPath = "$VmDir\$VmName.vdi"

& $VBoxManage createvm --name $VmName --ostype "ArchLinux_64" --register
& $VBoxManage modifyvm $VmName `
    --memory $MemoryMB `
    --cpus $Cpus `
    --vram 128 `
    --graphicscontroller vmsvga `
    --accelerate3d on `
    --firmware efi `
    --audio-driver dsound `
    --audio-out on `
    --nic1 nat `
    --boot1 dvd --boot2 disk --boot3 none --boot4 none

& $VBoxManage createhd --filename $VdiPath --size $DiskMB --format VDI
& $VBoxManage storagectl $VmName --name "SATA Controller" --add sata --controller IntelAhci
& $VBoxManage storageattach $VmName --storagectl "SATA Controller" --port 0 --device 0 --type hdd --medium $VdiPath

if (Test-Path $IsoPath) {
    & $VBoxManage storagectl $VmName --name "IDE Controller" --add ide
    & $VBoxManage storageattach $VmName --storagectl "IDE Controller" --port 0 --device 0 --type dvddrive --medium (Resolve-Path $IsoPath)
    Write-Host "Attached ISO: $IsoPath"
} else {
    Write-Warning "ISO not found yet at $IsoPath. Build it with scripts/build-iso.sh on Arch Linux, then attach it in VirtualBox."
}

Write-Host "VirtualBox VM '$VmName' created successfully (64-bit EFI, VMSVGA 3D, ${MemoryMB}MB RAM)."

