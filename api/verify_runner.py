"""Exercise only controlled fixtures through the same Docker boundary as grading."""

from sandbox import images, compile_source, run_case, docker

PROBE = r"""
#include <iostream>
#include <cstdlib>
#include <unistd.h>
#include <sys/socket.h>
#include <fcntl.h>
#include <cerrno>
#include <cstring>
#include <sys/mman.h>
using namespace std;
int main(){
    int n; cin>>n;
    if(n==1){
        if(getuid()!=65534 || getenv("DATABASE_URL")) return 1;
        if(socket(AF_INET,SOCK_STREAM,0)!=-1 || errno!=EPERM) return 2;
        if(open("/etc/hosts",O_RDONLY)!=-1 || errno!=EPERM) return 3;
        if(open("/tmp/probe",O_WRONLY|O_CREAT,0600)!=-1 || errno!=EPERM) return 4;
        if(fork()!=-1 || errno!=EPERM) return 5;
        cout<<"isolated";
    }
    if(n==2) while(true) {}
    if(n==3) cout<<string(65537,'a');
    if(n==4) sleep(30);
    if(n==5) {
        volatile char *p=new char[320*1024*1024];
        for(int i=0;i<320*1024*1024;i+=4096) p[i]=1;
    }
    if(n==6) return 42;
    if(n==7) cout<<string(65536,'b');
}
"""


def verify():
    from sandbox import require_local_engine

    require_local_engine()
    c, r = images()
    err, binary = compile_source(c, PROBE)
    if err:
        raise RuntimeError(binary)
    for case, expected in [
        (1, None),
        (2, "time_limit"),
        (3, "output_limit"),
        (4, "time_limit"),
        (5, "memory_limit"),
        (6, "runtime_error"),
        (7, None),
    ]:
        error, out = run_case(r, binary, str(case))
        if (
            error != expected
            or (case == 1 and out != "isolated")
            or (case == 7 and len(out) != 65536)
        ):
            raise RuntimeError(f"Boundary check {case} failed: {error}")
        print("Passed", case, expected or "normal exit", flush=True)
    if compile_source(c, "int main( {")[0] != "compile_error":
        raise RuntimeError("Compiler check failed")
    return c, r


if __name__ == "__main__":
    verify()
    if docker("ps", "-aq", "--filter", "label=cl.practice=isolated"):
        raise RuntimeError("Check container cleanup")
    print("Cleanup verified")
