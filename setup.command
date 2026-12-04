#!/bin/bash
cd "$(dirname "$0")"
npm install && npm run setup
read -r -p "按回车关闭窗口"
