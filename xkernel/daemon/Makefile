CC ?= gcc
CFLAGS = -Wall -Wextra -O2

all: xkerneld

xkerneld: xkerneld.c
	$(CC) $(CFLAGS) -o $@ $<

install: xkerneld
	install -Dm755 xkerneld $(DESTDIR)/usr/local/bin/xkerneld

clean:
	rm -f xkerneld

.PHONY: all install clean

