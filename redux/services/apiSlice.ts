import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type {
	BaseQueryFn,
	FetchArgs,
	FetchBaseQueryError,
} from '@reduxjs/toolkit/query';
import { logout } from '../features/authSlice';
import { Mutex } from 'async-mutex';
import { tabApiRoot } from './tabSession';

const mutex = new Mutex();
const baseQuery: ReturnType<typeof fetchBaseQuery> = async (args, api, options) => {
	const baseUrl = await tabApiRoot();
	return fetchBaseQuery({ baseUrl, credentials: 'include' })(args, api, options);
};
const baseQueryWithReauth: BaseQueryFn<
	string | FetchArgs,
	unknown,
	FetchBaseQueryError
> = async (args, api, extraOptions) => {
	await mutex.waitForUnlock();
	let result = await baseQuery(args, api, extraOptions);

	if (result.error?.status === 401 && !['getPublicAdvisers', 'getPublicDepartments', 'logout'].includes(api.endpoint)) {
		if (!mutex.isLocked()) {
			const release = await mutex.acquire();
			try {
				const refreshResult = await baseQuery(
					{
						url: '/jwt/refresh/',
						method: 'POST',
					},
					api,
					extraOptions
				);
				
				if (refreshResult.data) {
					result = await baseQuery(args, api, extraOptions);
				}
				if (!refreshResult.data || result.error?.status === 401) {
					sessionStorage.setItem('rkive-expired', '1');
					api.dispatch(logout());
				}
			} finally {
				release();
			}
		} else {
			await mutex.waitForUnlock();
			result = await baseQuery(args, api, extraOptions);
		}
	}
	return result;
};

export const apiSlice = createApi({
	reducerPath: 'api',
	baseQuery: baseQueryWithReauth,
	tagTypes: ['Workflow', 'Notifications', 'Accounts', 'Academic', 'Registrations', 'Bookmarks'],
	endpoints: () => ({}),
});
