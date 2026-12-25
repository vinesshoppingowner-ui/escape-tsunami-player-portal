import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';

export function useApplicationBlacklist(user) {
  const [entry, setEntry] = useState(null);
  const [loading, setLoading] = useState(Boolean(user?.id));

  useEffect(() => {
    if (!user?.id) {
      setEntry(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const rawIds = [user.email, user.roblox_username, user.data?.roblox_username].filter(Boolean);
    const lowerIds = Array.from(new Set(rawIds.map((v) => String(v).trim().toLowerCase()).filter(Boolean)));
    const allLookupIds = Array.from(new Set([...rawIds.map((v) => String(v).trim()), ...lowerIds]));

    const checkBlacklist = async () => {
      if (!allLookupIds.length) {
        if (!cancelled) {
          setEntry(null);
          setLoading(false);
        }
        return;
      }
      try {
        const page = await base44.entities.ApplicationBlacklist.filter(
          {
            $or: [
              { identifier: { $in: allLookupIds } },
              { roblox_username: { $in: allLookupIds } },
            ],
          },
          { sort: '-created_date', limit: 10 }
        );
        const items = page?.items || [];
        const matched = items.find((item) => {
          const idLower = String(item.identifier || '').trim().toLowerCase();
          const rbxLower = String(item.roblox_username || '').trim().toLowerCase();
          return lowerIds.includes(idLower) || (rbxLower && lowerIds.includes(rbxLower));
        });
        if (!cancelled) setEntry(matched || null);
      } catch {
        if (!cancelled) setEntry(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    checkBlacklist();

    const unsubscribe = base44.entities.ApplicationBlacklist.subscribe(() => {
      checkBlacklist();
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [user?.id, user?.email, user?.roblox_username, user?.data?.roblox_username]);

  return {
    blacklisted: Boolean(entry),
    entry,
    loading,
  };
}