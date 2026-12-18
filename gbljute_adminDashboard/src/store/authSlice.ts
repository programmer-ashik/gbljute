import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from '@/types';
import { clearAuthTokens, setAccessToken } from '@/utils/storage';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  /** False until the app has tried to restore the session from the refresh cookie. */
  sessionChecked: boolean;
}

const initialState: AuthState = {
  user: null,
  accessToken: null,
  isAuthenticated: false,
  sessionChecked: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{
        user: User;
        accessToken: string;
        /** Ignored: the refresh token stays in the httpOnly cookie. */
        refreshToken?: string;
      }>,
    ) => {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.isAuthenticated = true;
      state.sessionChecked = true;
      setAccessToken(action.payload.accessToken);
    },
    /** A new access token from a silent refresh. */
    tokenRefreshed: (state, action: PayloadAction<string>) => {
      state.accessToken = action.payload;
      state.isAuthenticated = true;
      setAccessToken(action.payload);
    },
    sessionCheckFinished: (state) => {
      state.sessionChecked = true;
    },
    updateUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
    },
    logout: (state) => {
      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      state.sessionChecked = true;
      clearAuthTokens();
    },
  },
});

export const { setCredentials, tokenRefreshed, sessionCheckFinished, updateUser, logout } = authSlice.actions;
export default authSlice.reducer;
