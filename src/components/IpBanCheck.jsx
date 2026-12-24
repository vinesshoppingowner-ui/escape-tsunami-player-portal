import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import BanOverlay from '@/components/BanOverlay';
import {
  generateFingerprint,
  setBanToken,
  hasBanToken,
  hasBanTokenIDB,
  clearBanToken,
  addBannedFingerprint,
  isFingerprintBanned,
  validateClient,
  checkIpIntelligence,
  solveChallenge,
} from '@/lib/banEvasion';
import { useAuth } from '@/lib/AuthContext';
import { getPrefs } from '@/lib/userPrefs';

export default function IpBanCheck({ children }) {
  const [status, setStatus] = useState('checking');
  const [ipBanInfo, setIpBanInfo] = useState(null);
  const { user, isLoadingAuth } = useAuth(); // 'checking' | 'banned' | 'ok'

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const fp = await generateFingerprint();
      // Check persistent Chromebook/device hardware lock tokens first
      const hasDeviceLock = hasBanToken() || (await hasBanTokenIDB()) || isFingerprintBanned(fp);

      // Check server-side IP & device fingerprint ban
      let ip = null;
      let serverBanned = false;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4000);
        const [ipRes, bans] = await Promise.all([
          fetch('https://api.ipify.org?format=json', { signal: ctrl.signal }).then((r) => r.json()).catch(() => ({})),
          base44.entities.IpBan.list().catch(() => []),
        ]);
        clearTimeout(timer);
        if (cancelled) return;
        ip = ipRes?.ip || null;
        const matchedBan =
          (bans || []).find(
            (b) => (ip && b.ip_address === ip) || b.ip_address === fp
          ) || null;
        serverBanned = Boolean(matchedBan);
        if (matchedBan) setIpBanInfo(matchedBan);
      } catch {}

      if (serverBanned || hasDeviceLock) {
        setBanToken(fp);
        addBannedFingerprint(fp);
        try {
          localStorage.removeItem('et_saved_accounts');
          localStorage.removeItem('et_saved_credentials');
        } catch {}
        if (!cancelled) setStatus('banned');
        return;
      }

      if (!cancelled) setStatus('ok');
    })();
    return () => { cancelled = true; };
  }, []);

  // Account-linked ban — stamp persistent Chromebook/device hardware lock so switching accounts cannot bypass the ban
  useEffect(() => {
    const isUserBanned =
      Boolean(user?.banned) ||
      Boolean(user?.data?.banned) ||
      (typeof user?.email === 'string' && user.email.trim().toLowerCase() === 'joe@escapetsunamifordevelopers.com');
    if (!isLoadingAuth && isUserBanned) {
      setStatus('banned');
      (async () => {
        const fp = await generateFingerprint();
        setBanToken(fp);
        addBannedFingerprint(fp);
        try {
          localStorage.removeItem('et_saved_accounts');
          localStorage.removeItem('et_saved_credentials');
        } catch {}
      })();
    }
  }, [user, isLoadingAuth]);

  // Record the user's IP and last_seen so admins can see it in user lookup
  useEffect(() => {
    if (isLoadingAuth || !user) return;
    (async () => {
      try {
        const ipRes = await fetch('https://api.ipify.org?format=json').then((r) => r.json());
        const hidden = getPrefs(user).hide_online_status;
        await base44.auth.updateMe({
          last_ip: ipRes.ip,
          ...(hidden ? { last_seen: null } : { last_seen: new Date().toISOString() }),
        });
      } catch {
        // Non-critical — fail silently
      }
    })();
  }, [user, isLoadingAuth]);

  const isBanned =
    status === 'banned' ||
    Boolean(user?.banned) ||
    Boolean(user?.data?.banned) ||
    (typeof user?.email === 'string' && user.email.trim().toLowerCase() === 'joe@escapetsunamifordevelopers.com');

  // Secondary parent-level watchdog so removing or hiding the ban overlay in DevTools immediately reloads the page
  useEffect(() => {
    if (!isBanned) return;
    let active = true;
    const checkOverlay = () => {
      if (!active) return;
      const el = document.querySelector('[data-ban-overlay="active"]');
      if (!el || !document.body.contains(el)) {
        active = false;
        window.location.reload();
        return;
      }
      const style = window.getComputedStyle(el);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        parseFloat(style.opacity || '1') < 0.8 ||
        style.pointerEvents === 'none'
      ) {
        active = false;
        window.location.reload();
      }
    };
    const timer = setInterval(checkOverlay, 250);
    const observer = new MutationObserver(checkOverlay);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'hidden'],
    });
    return () => {
      active = false;
      clearInterval(timer);
      observer.disconnect();
    };
  }, [isBanned]);

  if (isBanned) {
    return (
      <BanOverlay
        user={user}
        ipBan={ipBanInfo}
        onAdminUnbanned={() => {
          setIpBanInfo(null);
          setStatus('ok');
        }}
      />
    );
  }

  return children;
}