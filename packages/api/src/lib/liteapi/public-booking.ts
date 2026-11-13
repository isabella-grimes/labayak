/** Never expose Labayak's cost or margin to agencies. */
export function publicBooking(b: any) {
  const {
    net_amount: _n,
    markup_percent: _m,
    prebook_id: _p,
    raw_net_amount: _rn,
    raw_sell_amount: _rs,
    raw_refund_amount: _rr,
    raw_cancellation_fee: _rc,
    ...rest
  } = b
  return {
    ...rest,
    sell_amount: Number(b.sell_amount),
    refund_amount: b.refund_amount == null ? null : Number(b.refund_amount),
    cancellation_fee: b.cancellation_fee == null ? null : Number(b.cancellation_fee),
  }
}
