import { useEffect, useMemo, useState } from "react";

import { getMe } from "../api/client";
import type { User } from "../api/types";

export function useAuth() {
  const [me, setMe] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const token = localStorage.getItem("token");
    if (!token) {
      setMe(null);
      setLoading(false);
      return;
    }
    try {
      const user = await getMe();
      setMe(user);
    } catch {
      localStorage.removeItem("token");
      setMe(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const isAdmin = useMemo(() => me?.role === "admin", [me]);

  return { me, isAdmin, loading, refresh };
}
