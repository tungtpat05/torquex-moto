import { useEffect, useState, useCallback, ReactNode } from "react";
import { AuthContext, AuthContextType } from "./AuthContext";
import { User } from "../types/user";
import { getUser, logout as logoutAPI } from "../services/authService";
import { stompManager } from "../lib/stompClient";

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
    const [isLogin, setIsLogin] = useState(false);
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    const loginSuccess = useCallback((userData: User) => {
        setUser(userData);
        setIsLogin(true);
        void stompManager.reconnect();
    }, []);

    const refetchUser = useCallback(async () => {
        try {
            const userData = await getUser();
            setUser(userData);
            setIsLogin(true);
        } catch (_err) {
            setUser(null);
            setIsLogin(false);
        }
    }, []);

    // Fetch user info on app initialization via HttpOnly cookie
    useEffect(() => {
        refetchUser().finally(() => setLoading(false));
    }, [refetchUser]);

    const logout = async () => {
        try {
            await logoutAPI();
        } catch (_err) {
            console.error("Logout error:", _err);
        } finally {
            setUser(null);
            setIsLogin(false);
            void stompManager.reconnect();
        }
    };

    const value: AuthContextType = {
        isLogin,
        user,
        loading,
        loginSuccess,
        refetchUser,
        logout,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
