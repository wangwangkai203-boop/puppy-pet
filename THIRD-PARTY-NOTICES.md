# Third-Party Open-Source Notices

This project integrates and/or redistributes components from the following
open-source projects. All third-party components remain the property of their
respective copyright holders and are governed by their original licenses.

---

## 1. Filee (`KnifeLemon/Filee`) — Offline File Conversion Engine

- **Project**: https://github.com/KnifeLemon/Filee
- **Version**: 2.0.0 (`filee-cli`)
- **License**: MIT License
- **Upstream Third-Party Notices**: https://github.com/KnifeLemon/Filee/blob/main/THIRD-PARTY-NOTICES.md

```text
MIT License

Copyright (c) 2026 Myeonggu Kim (KnifeLemon) and Filee contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Notable Components Bundled Inside `filee-cli` (Portable Releases)

Portable binary releases bundle the self-contained `filee-cli` command-line
runtime and conversion sub-components, including:

- **.NET Runtime (`Microsoft.NETCore.App.Runtime.win-x64`)** — MIT License (Microsoft Corporation)
- **Magick.NET / ImageMagick (`Magick.NET-Q8-AnyCPU`)** — Apache-2.0 License
- **SkiaSharp & HarfBuzzSharp** — MIT License (Microsoft / Skia & HarfBuzz authors)
- **PDFium (`bblanchon.PDFium.Win32`)** — Apache-2.0 / BSD-3-Clause License
- **UglyToad.PdfPig** — Apache-2.0 License
- **PDFsharp** — MIT License
- **7-Zip (`resources/engine/engines/7zip/7z.exe`)** — GNU LGPL-2.1+ with unRAR restriction / BSD-3-Clause (invoked as a separate external executable; full license text included at `resources/engine/engines/7zip/License.txt`)
- **rhwp (`resources/engine/engines/rhwp/rhwp.exe`)** — MIT License (Copyright (c) 2025-2026 Edward Kim; full license text included at `resources/engine/engines/rhwp/LICENSE`)
- **ACadSharp, AngleSharp, ExCSS, ExcelDataReader, Markdig, MimeKitLite, MsgReader, OpenMcdf, PDFtoImage, RtfPipe, SharpCompress, SharpGLTF, Svg.Skia, Tomlyn, Unhwp, YamlDotNet** — MIT / permissive licenses
- **UTF.Unknown** — MPL-2.0 License

For the complete upstream dependency attribution list, see Filee's official
`THIRD-PARTY-NOTICES.md` at https://github.com/KnifeLemon/Filee/blob/main/THIRD-PARTY-NOTICES.md.

---

## 2. Electron & Chromium

- **Project**: https://github.com/electron/electron
- **Version**: 35.7.5
- **License**: MIT License (Electron) + BSD/MIT/LGPL/Apache (Chromium)

```text
Copyright (c) Electron contributors
Copyright (c) 2013-2020 GitHub Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

In portable binary releases, Electron's full `LICENSE` and Chromium's complete
third-party license compendium (`LICENSES.chromium.html`) are included in the
`licenses/` folder of the distribution package.

---

## 3. Three.js

- **Project**: https://github.com/mrdoob/three.js
- **Version**: 0.175.0
- **License**: MIT License

```text
The MIT License

Copyright © 2010-2025 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
