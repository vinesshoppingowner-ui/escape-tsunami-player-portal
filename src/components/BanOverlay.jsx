import { useEffect, useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { UNLISTED_ID } from '@/lib/unlistedAppeal';
import { WEBSITE_BAN_TYPE } from '@/lib/banAppealGuard';
import BanAppealForm from '@/components/BanAppealForm';
import BanAppealStatus from '@/components/BanAppealStatus';
import { getBanStart, appealCoversBan } from '@/lib/banStart';
const BAN_HAZARD_CSS = `
.ban-hazard-card {
  box-sizing: border-box;
  width: 448px;
  max-width: 100%;
  margin: 24px auto;
  padding: 0;
  background: #0D0F12;
  color: #FAF9F6;
  border: 1px solid #39352a;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 22px 60px rgba(20,19,15,.28), inset 0 1px 0 rgba(255,255,255,.05);
  animation: ban-hazard-arrive .55s cubic-bezier(.2,.75,.25,1) both;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
}
.ban-hazard-head {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  padding: 30px 28px 26px;
  text-align: center;
  background: linear-gradient(135deg, rgba(245,158,11,.18), rgba(245,158,11,.045) 62%, transparent);
  border-bottom: 1px solid rgba(245,158,11,.23);
}
.ban-hazard-head::before {
  content: "";
  position: absolute;
  z-index: -1;
  inset: -45% -20%;
  background: repeating-linear-gradient(135deg, transparent 0 22px, rgba(245,158,11,.11) 22px 34px, transparent 34px 56px);
  transform: translateX(14%);
  opacity: .6;
}
.ban-hazard-icon {
  position: relative;
  width: 80px;
  height: 80px;
  margin: 0 auto 17px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #1b1d20;
  border: 2px solid rgba(250,249,246,.17);
  color: #aaa79e;
}
.ban-hazard-icon svg {
  width: 42px;
  height: 42px;
}
.ban-hazard-icon svg.ban-hazard-slash {
  position: absolute;
  inset: 0;
  width: 80px;
  height: 80px;
  color: #f59e0b;
  filter: drop-shadow(0 0 7px rgba(245,158,11,.42));
}
.ban-hazard-icon::after {
  content: "";
  position: absolute;
  inset: -9px;
  border-radius: 50%;
  z-index: -1;
  background: radial-gradient(circle, rgba(245,158,11,.36), rgba(245,158,11,.08) 46%, transparent 72%);
  animation: ban-hazard-beacon 2.8s ease-in-out infinite;
}
.ban-hazard-head h1 {
  margin: 0;
  color: #fff;
  font-size: 28px;
  line-height: 1.08;
  font-weight: 900;
  letter-spacing: -1px;
  text-transform: uppercase;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
}
.ban-hazard-head p {
  max-width: 355px;
  margin: 10px auto 0;
  color: #bcb9b1;
  font-size: 13px;
  line-height: 1.5;
}
.ban-hazard-body {
  padding: 20px 24px 23px;
}
.ban-hazard-tiles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
}
.ban-hazard-tile {
  min-width: 0;
  min-height: 69px;
  box-sizing: border-box;
  padding: 12px 13px;
  background: #181B20;
  border: 1px solid #303238;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
}
.ban-hazard-tile:nth-child(2) {
  grid-column: span 1;
}
.ban-hazard-tile:nth-child(5) {
  grid-column: span 2;
}
.ban-hazard-label {
  color: #f5b942;
  font-size: 10px;
  line-height: 1.2;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 1.35px;
}
.ban-hazard-value {
  color: #f5f3ee;
  font-size: 13px;
  line-height: 1.35;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.ban-hazard-appeal {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid #303238;
}
.ban-hazard-appeal > button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #f5b942;
  font: 600 13px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
  text-align: left;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
  transition: color .18s ease, text-shadow .18s ease;
}
.ban-hazard-appeal > button:hover {
  color: #ffd16d;
  text-shadow: 0 0 12px rgba(245,158,11,.24);
}
.ban-hazard-appeal > button:active {
  color: #e69300;
}
.ban-hazard-appeal > button:focus-visible {
  outline: 2px solid #f59e0b;
  outline-offset: 4px;
  border-radius: 2px;
}
@keyframes ban-hazard-beacon {
  0%, 100% { opacity: .48; transform: scale(.94); }
  50% { opacity: 1; transform: scale(1.05); }
}
@keyframes ban-hazard-arrive {
  from { opacity: 0; transform: translateY(9px); }
  to { opacity: 1; transform: translateY(0); }
}
`;

export default function BanOverlay({ user, ipBan }) {
  const overlayRef = useRef(null);
  const cardRef = useRef(null);
  const [reporting, setReporting] = useState(false);
  const [latest, setLatest] = useState(null);
  const reason = user?.data?.banned_reason || user?.banned_reason || ipBan?.reason || 'Violation of website rules';
  const bannedAt = user?.data?.banned_at || user?.banned_at || ipBan?.created_date;
  const bannedUntil = user?.data?.banned_until || user?.banned_until;
  const username = user?.data?.roblox_username || user?.roblox_username;
  const accountName = user?.full_name || user?.email?.split('@')[0] || username || 'Unknown User';

  useEffect(() => {
    if (!username) return;
    base44.entities.Appeal.filter({ roblox_username: username, moderation_id: UNLISTED_ID, unlisted_type: WEBSITE_BAN_TYPE }, { sort: '-created_date', limit: 1 })
      .then(async (r) => {
        const a = r.items?.[0] || null;
        if (a?.status === 'Approved' && !appealCoversBan(a, await getBanStart(user))) setLatest(null);
        else setLatest(a);
      });
  }, [username, reporting]);

  // Watchdog: if the ban overlay is removed or hidden via Inspect Element / Console, auto-reload immediately
  useEffect(() => {
    let active = true;
    const mountedAt = Date.now();
    const triggerReload = () => {
      if (!active) return;
      active = false;
      window.location.reload();
    };

    const verifyIntegrity = () => {
      if (!active) return;
      const el = overlayRef.current;
      const card = cardRef.current;
      if (!el || !document.body.contains(el) || !card || !el.contains(card)) {
        triggerReload();
        return;
      }
      const style = window.getComputedStyle(el);
      const cardStyle = window.getComputedStyle(card);
      const animationDone = Date.now() - mountedAt > 800;
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        parseFloat(style.opacity || '1') < 0.8 ||
        style.pointerEvents === 'none' ||
        parseInt(style.zIndex || '0', 10) < 50 ||
        el.offsetWidth < window.innerWidth * 0.5 ||
        el.offsetHeight < window.innerHeight * 0.5 ||
        cardStyle.display === 'none' ||
        cardStyle.visibility === 'hidden' ||
        (animationDone && parseFloat(cardStyle.opacity || '1') < 0.8)
      ) {
        triggerReload();
      }
    };

    const observer = new MutationObserver(() => {
      verifyIntegrity();
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'hidden'],
    });

    const interval = setInterval(verifyIntegrity, 350);

    return () => {
      active = false;
      observer.disconnect();
      clearInterval(interval);
    };
  }, []);

  const isTempBan = bannedUntil && new Date(bannedUntil) > new Date();

  return (
    <div ref={overlayRef} data-ban-overlay="active" className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#0B0D13] backdrop-blur-sm overflow-y-auto">
      <style>{BAN_HAZARD_CSS}</style>
      <div ref={cardRef} className="ban-hazard-card">
        <div className="ban-hazard-head">
          <div className="ban-hazard-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="4" y="3" width="16" height="18" rx="2" strokeDasharray="3 2" />
              <path d="M4 9 20 20" strokeWidth="2" />
              <circle cx="12" cy="11" r="3.5" />
              <path d="M5 21h14" />
            </svg>
            <svg className="ban-hazard-slash" viewBox="0 0 80 80" fill="none" aria-hidden="true">
              <circle cx="40" cy="40" r="38" stroke="currentColor" strokeWidth="3" opacity=".8" />
              <line x1="12" y1="12" x2="68" y2="68" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
          </div>
          <h1>Account banned</h1>
          <p>You can&apos;t use the Escape Tsunami for Developers portal right now.</p>
        </div>

        <div className="ban-hazard-body">
          <div className="ban-hazard-tiles">
            <Tile label="Account" value={accountName} />
            <Tile label="Reason" value={reason} />
            <Tile label="Date" value={bannedAt ? new Date(bannedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'} />
            <Tile label="ID" value={user?.id || 'ip-ban'} />
            {isTempBan && (
              <Tile label="Expires" value={new Date(bannedUntil).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })} />
            )}
          </div>

          <div className="ban-hazard-appeal">
            {latest && !reporting && <div className="mb-4"><BanAppealStatus appeal={latest} /></div>}
            {latest?.status === 'Approved' ? null : reporting ? (
              <BanAppealForm user={user} reason={reason} onCancel={() => setReporting(false)} />
            ) : (
              <button type="button" onClick={() => setReporting(true)}>
                {latest ? 'Send another report' : 'Think this is a mistake? Let us know'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value }) {
  return (
    <div className="ban-hazard-tile">
      <span className="ban-hazard-label">{label}</span>
      <span className="ban-hazard-value">{value}</span>
    </div>
  );
}