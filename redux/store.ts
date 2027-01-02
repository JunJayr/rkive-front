import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit';
import { apiSlice } from './services/apiSlice';
import authReducer, { logout } from './features/authSlice';

/**
 * On logout, drop every cached RTK Query result and any persisted auth
 * entries. API cache entries are keyed by endpoint+args (not by user), so
 * without this reset a subsequent login in the same SPA session would be
 * served the previous account's profile/notifications/applications from
 * cache until a manual browser refresh. Centralising on the logout
 * action covers every logout path (sidebar, topbar, expired-session
 * reauth failure) without forcing a page reload.
 */
const authCacheResetListener = createListenerMiddleware();
authCacheResetListener.startListening({
  actionCreator: logout,
  effect: (_action, listenerApi) => {
    listenerApi.dispatch(apiSlice.util.resetApiState());
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('authState');
      sessionStorage.removeItem('rkive-status-start');
      localStorage.removeItem('token');
    }
  },
});

export const store = configureStore({
	reducer: {
		[apiSlice.reducerPath]: apiSlice.reducer,
		auth: authReducer,
	},
	middleware: getDefaultMiddleware =>
		getDefaultMiddleware({
			serializableCheck: false,
		}).concat(authCacheResetListener.middleware, apiSlice.middleware),
	devTools: process.env.NODE_ENV !== 'production',
});

export type RootState = ReturnType<(typeof store)['getState']>;
export type AppDispatch = (typeof store)['dispatch'];
