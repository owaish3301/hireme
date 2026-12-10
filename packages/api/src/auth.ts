export type RefreshToken = {
  accessToken: string;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  isOnboarded: boolean;
};
