"""Repackage complete, CRC checked CSV records from a partial KT1 zip for a pilot."""
import struct,zipfile,zlib,sys,re
from pathlib import Path
root=Path('private')
(root/'subset').mkdir(exist_ok=True)
with open(sys.argv[1],'rb') as f, zipfile.ZipFile(root/'subset/kt1.zip','x',compression=8) as z:
    while len(z.filelist)<50000:
        header=f.read(30)
        if len(header)!=30 or header[:4]!=b'PK\x03\x04':break
        sig,version,flags,method,_,_,crc,n,size,name,extra=struct.unpack('<4s5H3I2H',header)
        assert not flags&9 and max(n,size)<64000000
        path=f.read(name).decode()
        f.read(extra)
        b=f.read(n)
        if len(b)!=n:break
        if not re.fullmatch('KT1/u[0-9]+[.]csv',path):continue
        content=zlib.decompress(b,-15) if method==8 else b
        assert zlib.crc32(content)==crc and len(content)==size
        z.writestr(zipfile.ZipInfo(path),content,compress_type=8)
    print(len(z.filelist))

