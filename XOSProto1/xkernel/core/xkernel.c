/*
 * Xkernel Core (64-bit x86_64 Freestanding / UEFI Entry)
 * Part of XOSProto1
 *
 * Compiles as a 64-bit UEFI application/core (XKERNEL.EFI) using mingw64 or
 * clang/lld, providing the standalone Xkernel hardware-level bootstrap.
 */

#include <stdint.h>
#include <stddef.h>

typedef uint64_t EFI_STATUS;
typedef void* EFI_HANDLE;

typedef struct {
    uint64_t Signature;
    uint32_t Revision;
    uint32_t HeaderSize;
    uint32_t CRC32;
    uint32_t Reserved;
} EFI_TABLE_HEADER;

typedef struct EFI_SIMPLE_TEXT_OUTPUT_PROTOCOL EFI_SIMPLE_TEXT_OUTPUT_PROTOCOL;

typedef EFI_STATUS (*EFI_TEXT_STRING)(
    EFI_SIMPLE_TEXT_OUTPUT_PROTOCOL *This,
    const uint16_t *String
);

typedef EFI_STATUS (*EFI_TEXT_CLEAR_SCREEN)(
    EFI_SIMPLE_TEXT_OUTPUT_PROTOCOL *This
);

struct EFI_SIMPLE_TEXT_OUTPUT_PROTOCOL {
    void *Reset;
    EFI_TEXT_STRING OutputString;
    void *TestString;
    void *QueryMode;
    void *SetMode;
    void *SetAttribute;
    EFI_TEXT_CLEAR_SCREEN ClearScreen;
};

typedef struct {
    EFI_TABLE_HEADER Hdr;
    uint16_t *FirmwareVendor;
    uint32_t FirmwareRevision;
    EFI_HANDLE ConsoleInHandle;
    void *ConIn;
    EFI_HANDLE ConsoleOutHandle;
    EFI_SIMPLE_TEXT_OUTPUT_PROTOCOL *ConOut;
    EFI_HANDLE StandardErrorHandle;
    EFI_SIMPLE_TEXT_OUTPUT_PROTOCOL *StdErr;
    void *RuntimeServices;
    void *BootServices;
} EFI_SYSTEM_TABLE;

static void uefi_print(EFI_SYSTEM_TABLE *SystemTable, const uint16_t *msg) {
    if (SystemTable && SystemTable->ConOut && SystemTable->ConOut->OutputString) {
        SystemTable->ConOut->OutputString(SystemTable->ConOut, msg);
    }
}

EFI_STATUS efi_main(EFI_HANDLE ImageHandle, EFI_SYSTEM_TABLE *SystemTable) {
    (void)ImageHandle;

    if (SystemTable && SystemTable->ConOut && SystemTable->ConOut->ClearScreen) {
        SystemTable->ConOut->ClearScreen(SystemTable->ConOut);
    }

    uefi_print(SystemTable, u"========================================\r\n");
    uefi_print(SystemTable, u"  XOSProto1 :: Xkernel 64-bit Core v0.1 \r\n");
    uefi_print(SystemTable, u"  Arch: x86_64 | Dual-Kernel Co-Host    \r\n");
    uefi_print(SystemTable, u"  DE: PXDE (Pill X DE) | Lang: X++      \r\n");
    uefi_print(SystemTable, u"========================================\r\n");

    return 0; /* EFI_SUCCESS */
}

