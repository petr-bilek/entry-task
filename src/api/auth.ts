import {request} from './client';
import type {Credentials, User} from './types';

export const register = (credentials: Credentials) =>
  request<User>('/api/auth/register', {method: 'POST', body: credentials});

export const login = (credentials: Credentials) =>
  request<User>('/api/auth/login', {method: 'POST', body: credentials});

export const logout = () => request<void>('/api/auth/logout', {method: 'POST'});

export const getMe = () => request<User>('/api/me');
