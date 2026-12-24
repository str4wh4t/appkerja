export const EMAIL_DELIVERY_QUEUE = 'email-delivery';
export const EMAIL_DELIVERY_CONCURRENCY = 5;

export const EMAIL_ACTION_PURPOSES = [
  'activation',
  'verification',
  'password_reset',
] as const;

export type EmailDeliveryPurpose = (typeof EMAIL_ACTION_PURPOSES)[number];

export type EmailDeliveryJobData = {
  userId: string;
  purpose: EmailDeliveryPurpose;
};
