import { get, post, put } from '../utils/request'
import { API } from './api'
import type { User } from '../types'

interface LoginResponse {
  accessToken: string
  refreshToken: string
  user: User
}

export async function login(phone: string, password: string): Promise<LoginResponse> {
  return post<LoginResponse>(API.AUTH.LOGIN, { phone, password })
}

export async function wechatPhoneLogin(data: {
  loginCode: string
  phoneCode: string
  tenantId: number
}): Promise<LoginResponse> {
  return post<LoginResponse>(API.AUTH.WECHAT_PHONE, data)
}

export async function register(
  phone: string,
  password: string,
  nickname?: string,
  inviteCode?: string,
): Promise<{ id: number; phone: string; nickname: string }> {
  return post(API.AUTH.REGISTER, { phone, password, nickname, inviteCode })
}

export async function getProfile(): Promise<User> {
  return get<User>(API.USER.INFO)
}

export async function refreshToken(refreshTokenValue: string): Promise<{ accessToken: string }> {
  return post(API.AUTH.REFRESH, { refreshToken: refreshTokenValue })
}

export async function updateProfile(data: Partial<User>): Promise<User> {
  return put<User>(API.USER.UPDATE, data)
}

export async function logout(): Promise<void> {
  try {
    await post(API.AUTH.LOGOUT, undefined, { showLoading: false, showError: false })
  } catch (error) {
    console.error('logout request failed', error)
  }

  uni.removeStorageSync('token')
  uni.removeStorageSync('refreshToken')
  uni.removeStorageSync('userInfo')
  uni.removeStorageSync('tenantId')
}

export default {
  login,
  wechatPhoneLogin,
  register,
  getProfile,
  refreshToken,
  updateProfile,
  logout,
}

