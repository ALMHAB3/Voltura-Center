export type Translate = (ar: string, en: string) => string;

/** Turns a Supabase/network error into a clear, specific message for the customer. */
export function authErrorMessage(err: unknown, t: Translate): string {
  const e = (err ?? {}) as { code?: string; status?: number; message?: string };
  const code = e.code ?? '';
  const msg = (e.message ?? '').toLowerCase();
  if (msg.includes('must be configured') || msg.includes('invalid api key') || code === 'bad_jwt') {
    return t('إعدادات الاتصال بالخادم غير صحيحة. يرجى التواصل مع إدارة الموقع.', 'The server connection is not configured correctly. Please contact the site administrator.');
  }
  if (msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('load failed')) {
    return t('تعذر الاتصال بالخادم. تحقق من الإنترنت ثم حاول مجدداً.', 'Could not reach the server. Check your connection and try again.');
  }
  if (code === 'otp_expired' || msg.includes('token has expired') || msg.includes('otp')) {
    return t('رمز التحقق غير صحيح أو انتهت صلاحيته. اطلب رمزاً جديداً.', 'The verification code is incorrect or has expired. Request a new code.');
  }
  if (code === 'invalid_credentials' || msg.includes('invalid login')) {
    return t('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 'Incorrect email or password.');
  }
  if (code === 'email_not_confirmed' || msg.includes('not confirmed')) {
    return t('يرجى تأكيد بريدك الإلكتروني أولاً من الرسالة التي وصلتك.', 'Please confirm your email first using the message we sent you.');
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return t('هذا البريد مسجل مسبقاً. جرّب تسجيل الدخول.', 'This email is already registered. Try signing in.');
  }
  if (code === 'weak_password' || msg.includes('password should')) {
    return t('كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل مع أرقام وحروف.', 'Password is too weak. Use at least 8 characters with letters and numbers.');
  }
  if (code === 'email_address_invalid' || code === 'validation_failed') {
    return t('عنوان البريد الإلكتروني غير صالح.', 'The email address is not valid.');
  }
  if (code === 'signup_disabled') {
    return t('إنشاء الحسابات متوقف حالياً.', 'Sign-ups are currently disabled.');
  }
  if (code.includes('rate_limit') || e.status === 429) {
    return t('محاولات كثيرة. انتظر قليلاً ثم حاول مجدداً.', 'Too many attempts. Please wait a little and try again.');
  }
  if (msg.includes('sending') && msg.includes('email')) {
    return t('تعذر إرسال رسالة التحقق. حاول لاحقاً أو تواصل معنا.', 'Could not send the verification email. Please try again later or contact us.');
  }
  return t('تعذر إكمال العملية. تحقق من البيانات ثم حاول مجدداً.', 'Could not complete this request. Check your details, then try again.');
}
