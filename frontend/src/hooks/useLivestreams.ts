import { useCallback, useEffect, useState } from "react";
import {
  getPublicLivestreamById,
  getPublicLivestreams,
  getStaffLivestreams,
} from "../services/livestreamService";
import { LivestreamPublicSession, LivestreamStaffSession } from "../types/livestream";

export const usePublicLivestreams = () => {
  const [sessions, setSessions] = useState<LivestreamPublicSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getPublicLivestreams();
      setSessions(data);
    } catch (_err) {
      setError("Failed to load live race broadcasts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  return { sessions, loading, error, refetch: fetchSessions };
};

export const usePublicLivestreamDetail = (sessionId: number | null) => {
  const [session, setSession] = useState<LivestreamPublicSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDetail = useCallback(async () => {
    if (!sessionId || !Number.isFinite(sessionId)) {
      setLoading(false);
      setError("Invalid livestream ID");
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const data = await getPublicLivestreamById(sessionId);
      setSession(data);
    } catch (_err) {
      setError("Livestream session not found or unavailable");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void fetchDetail();
  }, [fetchDetail]);

  return { session, loading, error, refetch: fetchDetail };
};

export const useStaffLivestreams = () => {
  const [sessions, setSessions] = useState<LivestreamStaffSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getStaffLivestreams();
      setSessions(data);
    } catch (_err) {
      setError("Failed to load staff livestream sessions");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  return { sessions, loading, error, refetch: fetchSessions };
};
