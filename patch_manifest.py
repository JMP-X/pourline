"""Rewrites the placeholder attribute android:revisionCode (0x010104d5) to usesPermissionFlags (0x01010644) in a compiled manifest."""
import struct, sys, zipfile, shutil
src, dst = sys.argv[1:]
old, new = struct.pack('<I', 0x010104d5), struct.pack('<I', 0x01010644)
with zipfile.ZipFile(src) as a, zipfile.ZipFile(dst, 'w') as z:
    for i in a.infolist():
        d = a.read(i)
        if i.filename == 'AndroidManifest.xml':
            assert d.count(old) == 1
            d = d.replace(old, new)
        z.writestr(i, d, zipfile.ZIP_STORED if i.filename == 'resources.arsc' else zipfile.ZIP_DEFLATED)
