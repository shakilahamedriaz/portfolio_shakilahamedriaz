#!/usr/bin/env bash
# Rebuild the PDF from resume.html (needs Google Chrome).
cd "$(dirname "$0")"
"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="$(pwd -W)/Shakil_Ahamed_Riaz - Resume.pdf" "file:///$(pwd -W)/resume.html" 2>/dev/null
