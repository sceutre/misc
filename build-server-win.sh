#!/bin/sh -x

cp -f server/cert/* dist/appdata/cert
OPEN_SSL="/c/Program Files/OpenSSL Library/openssl-4.1"
g++ server/src/misc.cc "-I${OPEN_SSL}\include" "-L${OPEN_SSL}\lib" -D_WIN32_WINNT=0x0A00 -DWINVER=0x0A00 -std=c++20 -o dist/misc -lssl -lcrypto -lcrypt32 -lws2_32 -O3
