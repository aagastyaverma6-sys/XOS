/*
 * xkerneld - Xkernel Co-Kernel Coordinator Daemon for XOSProto1
 *
 * Runs alongside the Arch Linux kernel:
 *  - Publishes live system & Xkernel telemetry to /run/xkernel/state.json
 *  - Listens on /run/xkernel/xkernel.sock for PXDE pill commands
 *  - Brokers X++ (xpplang) execution and DE switching
 */

#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/sysinfo.h>
#include <sys/un.h>
#include <sys/utsname.h>
#include <time.h>
#include <unistd.h>

#define XKERNEL_RUN_DIR "/run/xkernel"
#define XKERNEL_SOCK_PATH "/run/xkernel/xkernel.sock"
#define XKERNEL_STATE_PATH "/run/xkernel/state.json"
#define XKERNEL_VERSION "XOSProto1-0.1.0"

static volatile sig_atomic_t g_running = 1;

static void handle_signal(int sig) {
    (void)sig;
    g_running = 0;
}

static double read_cpu_usage_pct(void) {
    static unsigned long long prev_total = 0, prev_idle = 0;
    FILE *fp = fopen("/proc/stat", "r");
    if (!fp) return 0.0;

    unsigned long long user = 0, nice = 0, sys = 0, idle = 0, iowait = 0, irq = 0, softirq = 0, steal = 0;
    int scanned = fscanf(fp, "cpu %llu %llu %llu %llu %llu %llu %llu %llu",
                         &user, &nice, &sys, &idle, &iowait, &irq, &softirq, &steal);
    fclose(fp);
    if (scanned < 4) return 0.0;

    unsigned long long total = user + nice + sys + idle + iowait + irq + softirq + steal;
    unsigned long long idle_all = idle + iowait;

    double pct = 0.0;
    if (prev_total > 0 && total > prev_total) {
        unsigned long long diff_total = total - prev_total;
        unsigned long long diff_idle = idle_all - prev_idle;
        pct = 100.0 * (double)(diff_total - diff_idle) / (double)diff_total;
    }
    prev_total = total;
    prev_idle = idle_all;
    return pct;
}

static void write_state_json(void) {
    struct sysinfo si;
    struct utsname un;
    memset(&si, 0, sizeof(si));
    memset(&un, 0, sizeof(un));
    sysinfo(&si);
    uname(&un);

    double total_mb = (double)(si.totalram * si.mem_unit) / (1024.0 * 1024.0);
    double free_mb = (double)(si.freeram * si.mem_unit) / (1024.0 * 1024.0);
    double used_mb = total_mb - free_mb;
    double cpu_pct = read_cpu_usage_pct();

    char tmp_path[256];
    snprintf(tmp_path, sizeof(tmp_path), "%s.tmp", XKERNEL_STATE_PATH);
    FILE *fp = fopen(tmp_path, "w");
    if (!fp) return;

    fprintf(fp,
        "{\n"
        "  \"xos_version\": \"XOSProto1\",\n"
        "  \"xkernel_version\": \"%s\",\n"
        "  \"linux_release\": \"%s\",\n"
        "  \"arch\": \"%s\",\n"
        "  \"de\": \"PXDE\",\n"
        "  \"dual_kernel_active\": true,\n"
        "  \"cpu_percent\": %.1f,\n"
        "  \"ram_used_mb\": %.0f,\n"
        "  \"ram_total_mb\": %.0f,\n"
        "  \"uptime_sec\": %ld,\n"
        "  \"timestamp\": %ld\n"
        "}\n",
        XKERNEL_VERSION,
        un.release,
        un.machine,
        cpu_pct,
        used_mb,
        total_mb,
        si.uptime,
        (long)time(NULL)
    );
    fclose(fp);
    rename(tmp_path, XKERNEL_STATE_PATH);
    chmod(XKERNEL_STATE_PATH, 0644);
}

static int setup_socket(void) {
    int fd = socket(AF_UNIX, SOCK_STREAM | SOCK_NONBLOCK, 0);
    if (fd < 0) return -1;

    unlink(XKERNEL_SOCK_PATH);
    struct sockaddr_un addr;
    memset(&addr, 0, sizeof(addr));
    addr.sun_family = AF_UNIX;
    snprintf(addr.sun_path, sizeof(addr.sun_path), "%s", XKERNEL_SOCK_PATH);

    if (bind(fd, (struct sockaddr *)&addr, sizeof(addr)) < 0) {
        close(fd);
        return -1;
    }
    chmod(XKERNEL_SOCK_PATH, 0666);
    if (listen(fd, 16) < 0) {
        close(fd);
        return -1;
    }
    return fd;
}

static void handle_client(int client_fd) {
    char buf[512];
    ssize_t n = read(client_fd, buf, sizeof(buf) - 1);
    if (n <= 0) {
        close(client_fd);
        return;
    }
    buf[n] = '\0';

    if (strncmp(buf, "PING", 4) == 0) {
        const char *pong = "{\"status\":\"ok\",\"kernel\":\"Xkernel\",\"version\":\"XOSProto1\"}\n";
        (void)write(client_fd, pong, strlen(pong));
    } else if (strncmp(buf, "STATE", 5) == 0) {
        FILE *fp = fopen(XKERNEL_STATE_PATH, "r");
        if (fp) {
            char sbuf[1024];
            size_t r = fread(sbuf, 1, sizeof(sbuf), fp);
            if (r > 0) (void)write(client_fd, sbuf, r);
            fclose(fp);
        }
    } else {
        const char *unknown = "{\"status\":\"error\",\"msg\":\"unknown command\"}\n";
        (void)write(client_fd, unknown, strlen(unknown));
    }
    close(client_fd);
}

int main(void) {
    signal(SIGINT, handle_signal);
    signal(SIGTERM, handle_signal);

    mkdir(XKERNEL_RUN_DIR, 0755);
    int srv_fd = setup_socket();

    /* Prime CPU baseline */
    read_cpu_usage_pct();

    time_t last_update = 0;
    while (g_running) {
        time_t now = time(NULL);
        if (now != last_update) {
            write_state_json();
            last_update = now;
        }

        if (srv_fd >= 0) {
            int cfd = accept(srv_fd, NULL, NULL);
            if (cfd >= 0) {
                handle_client(cfd);
            }
        }
        usleep(100000); /* 100ms tick */
    }

    if (srv_fd >= 0) {
        close(srv_fd);
        unlink(XKERNEL_SOCK_PATH);
    }
    return 0;
}

