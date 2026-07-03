#!/bin/sh -x

cp -f server/cert/* dist/appdata/cert
g++ server/src/misc.cc -std=c++20 -o dist/misc -lssl -lcrypto -O3
