export const CONTACT_REPLY_QUEUE = 'contact-reply-delivery';
export const CONTACT_REPLY_CONCURRENCY = 5;

export type ContactReplyJobData = {
  submissionId: string;
  repliedByUserId: string;
  replyBody: string;
};