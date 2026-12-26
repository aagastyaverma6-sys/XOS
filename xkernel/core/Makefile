CC ?= gcc
CFLAGS = -ffreestanding -fno-stack-protector -fno-stack-check -fshort-wchar -mno-red-zone -Wall -Wextra -O2
LDFLAGS = -nostdlib -shared -Wl,--subsystem,10 -e efi_main

all: XKERNEL.EFI

XKERNEL.EFI: xkernel.c
	$(CC) $(CFLAGS) $(LDFLAGS) -o $@ $<

clean:
	rm -f XKERNEL.EFI

.PHONY: all clean

