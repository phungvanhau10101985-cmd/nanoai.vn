#!/bin/sh
# Cổng 3000 chỉ cho nginx trên máy. Request phá từ internet phải đi qua 443 để bị hạn mức.
if command -v iptables >/dev/null 2>&1; then
  iptables -C INPUT -i lo -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -i lo -j ACCEPT
  iptables -C INPUT -p tcp --dport 3000 ! -s 127.0.0.1 -j DROP 2>/dev/null || \
    iptables -I INPUT -p tcp --dport 3000 ! -s 127.0.0.1 -j DROP
fi
if command -v ip6tables >/dev/null 2>&1; then
  ip6tables -C INPUT -i lo -j ACCEPT 2>/dev/null || ip6tables -I INPUT 1 -i lo -j ACCEPT
  ip6tables -C INPUT -p tcp --dport 3000 ! -s ::1 -j DROP 2>/dev/null || \
    ip6tables -I INPUT -p tcp --dport 3000 ! -s ::1 -j DROP
fi
