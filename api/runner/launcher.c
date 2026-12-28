// The only file in the runtime image. Consume just the executable frame,
// leaving stdin positioned at the current test. No shell or writable mounts.
#define _GNU_SOURCE
#include <errno.h>
#include <linux/audit.h>
#include <linux/filter.h>
#include <linux/seccomp.h>
#include <stddef.h>
#include <stdint.h>
#include <sys/mman.h>
#include <sys/prctl.h>
#include <sys/syscall.h>
#include <unistd.h>
#include <fcntl.h>

#if defined(__aarch64__)
#define NATIVE_ARCH AUDIT_ARCH_AARCH64
#elif defined(__x86_64__)
#define NATIVE_ARCH AUDIT_ARCH_X86_64
#else
#error Unsupported architecture
#endif

#define ALLOW(name) BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K, SYS_##name, 0, 1), BPF_STMT(BPF_RET|BPF_K, SECCOMP_RET_ALLOW)
static int restrict_calls(void) {
    struct sock_filter rules[] = {
        BPF_STMT(BPF_LD|BPF_W|BPF_ABS, offsetof(struct seccomp_data, arch)),
        BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K, NATIVE_ARCH, 1, 0),
        BPF_STMT(BPF_RET|BPF_K, SECCOMP_RET_KILL_PROCESS),
        BPF_STMT(BPF_LD|BPF_W|BPF_ABS, offsetof(struct seccomp_data, nr)),
        ALLOW(read), ALLOW(write), ALLOW(readv), ALLOW(writev), ALLOW(close),
        ALLOW(lseek), ALLOW(fstat), ALLOW(ioctl), ALLOW(fcntl),
        ALLOW(mmap), ALLOW(munmap), ALLOW(mprotect), ALLOW(brk), ALLOW(madvise),
        ALLOW(mremap), ALLOW(set_tid_address), ALLOW(set_robust_list),
        ALLOW(rt_sigaction), ALLOW(rt_sigprocmask), ALLOW(rt_sigreturn),
        ALLOW(clock_gettime), ALLOW(clock_nanosleep), ALLOW(nanosleep),
        ALLOW(gettimeofday), ALLOW(getrandom), ALLOW(futex), ALLOW(sched_yield),
        ALLOW(getpid), ALLOW(gettid), ALLOW(getuid), ALLOW(geteuid),
        ALLOW(exit), ALLOW(exit_group),
#ifdef SYS_arch_prctl
        ALLOW(arch_prctl),
#endif
        // Only the inherited, close-on-exec file descriptor can launch.
        BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K, SYS_execveat, 0, 3),
        BPF_STMT(BPF_LD|BPF_W|BPF_ABS, offsetof(struct seccomp_data, args[0])),
        BPF_JUMP(BPF_JMP|BPF_JEQ|BPF_K, 3, 0, 1),
        BPF_STMT(BPF_RET|BPF_K, SECCOMP_RET_ALLOW),
        BPF_STMT(BPF_RET|BPF_K, SECCOMP_RET_ERRNO|EPERM)
    };
    struct sock_fprog filter = {sizeof(rules)/sizeof(*rules), rules};
    return prctl(PR_SET_NO_NEW_PRIVS,1,0,0,0) || prctl(PR_SET_SECCOMP,SECCOMP_MODE_FILTER,&filter);
}

int main(void) {
    uint32_t size;
    if (read(0,&size,sizeof size)!=sizeof size || !size || size>4194304) return 125;
    int fd=memfd_create("program",MFD_CLOEXEC);
    if (fd!=3) return 125;
    char buffer[16384];
    while (size) {
        ssize_t got=read(0,buffer,size<sizeof buffer?size:sizeof buffer);
        if (got<=0 || write(fd,buffer,got)!=got) return 125;
        size-=got;
    }
    char *argv[]={"program",NULL}, *env[]={NULL};
    if (restrict_calls()) return 125;
    syscall(SYS_execveat,fd,"",argv,env,AT_EMPTY_PATH);
    return 125;
}
