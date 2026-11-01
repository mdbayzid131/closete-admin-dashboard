export type IssueOptionItem = {
  id: string;
  desc: string;
  issueType: string;
  defaultOutcome: string;
  hasSubReasons?: boolean;
  subReasons?: string[];
};

export const getIssueOptionsForStatus = (status?: string): IssueOptionItem[] => {
  const s = (status || 'reserved').toLowerCase();
  const cancellation: IssueOptionItem = {
    id: 'Cancel order', desc: 'Refund the buyer and arrange return to the seller',
    issueType: 'cancellation', defaultOutcome: 'buyer_cancelled', hasSubReasons: true,
    subReasons: ['Buyer requested cancellation', 'Seller requested cancellation'],
  };
  if (['reserved', 'secured', 'collection_pending', 'awaiting collection'].includes(s)) return [
    { id: 'Seller unavailable', desc: 'Rearrange collection without refunding', issueType: 'seller_unavailable', defaultOutcome: 'seller_unavailable' }, cancellation,
  ];
  if (['collected', 'in_transit'].includes(s)) return [
    { id: 'Item failed authentication', desc: 'Refund buyer, delist item and record failed authentication', issueType: 'verification_failed', defaultOutcome: 'authentication_failed' },
    { id: 'Condition differs from listing', desc: 'Follow up with the customer before dispatch or cancellation', issueType: 'condition_differs', defaultOutcome: 'condition_differs' }, cancellation,
  ];
  if (['verified', 'verification', 'authenticated', 'ready_for_delivery', 'payout_processing'].includes(s)) return [cancellation];
  if (s === 'dispatched') return [
    { id: 'Buyer rejected', desc: 'Buyer declined delivery', issueType: 'buyer_refused', defaultOutcome: 'buyer_changed_mind', hasSubReasons: true, subReasons: ['Changed mind'] },
    { id: 'Buyer unavailable', desc: 'Rearrange delivery without refunding', issueType: 'buyer_unavailable', defaultOutcome: 'buyer_unavailable' },
  ];
  return [];
};
