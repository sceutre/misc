#!/bin/sh -x

SRC_DIR=web
OUT_DIR=dist/appdata/html

rm -rf dist/appdata/html/*
cp -r web/assets/* dist/appdata/html

web/node_modules/.bin/tsgo --project "${SRC_DIR}" --noEmit || exit
#web/node_modules/.bin/esbuild "${SRC_DIR}"/src/main.tsx --bundle --log-level=warning --outdir="${OUT_DIR}" --entry-names="[name]-[hash]" --target=es2022  "--external:/appdata/*" --sourcemap || exit
web/node_modules/.bin/esbuild "${SRC_DIR}"/src/main.tsx --bundle --log-level=warning --outdir="${OUT_DIR}" --entry-names="[name]-[hash]" --target=es2022  "--external:/appdata/*" --minify || exit

cd ${OUT_DIR} || exit
for file in main*.js
do
   sed -i -e "s/main.js/${file}/g" index.html
done
for file in main*.css
do
   sed -i -e "s/main.css/${file}/g" index.html
done
