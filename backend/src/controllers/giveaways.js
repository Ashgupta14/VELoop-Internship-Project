import { ApiError } from "../services/giveaways.js";
import { z } from "zod";
const input = z.strictObject({
  giveawayId: z.string().optional(),
  expectedFee: z
    .strictObject({
      amount: z.number().int().positive(),
      currency: z.enum(["VEs", "Tokens", "SVEs"]),
    })
    .optional(),
});
export function controllers(s) {
  return {
    current: () => s.list(false),
    previous: () => s.list(true),
    history: () => s.history(),
    details: (req) => s.get(req.params.id),
    winners: (req) => s.winners(req.params.id),
    status: (req) => s.personal(req.params.id, req.user.id),
    wallet: (req) => s.wallet(req.user.id),
    transactions: (req) => s.transactions(req.user.id),
    join: (req) => {
      const check = input.safeParse(req.body ?? {});
      if (
        !check.success ||
        (check.data.giveawayId !== undefined &&
          check.data.giveawayId !== req.params.id)
      )
        throw new ApiError(400, "INVALID_JOIN_REQUEST");
      return s.join(
        req.params.id,
        req.user.id,
        req.user.signals,
        check.data.expectedFee,
      );
    },
    claim: (req) => s.claim(req.params.id, req.user.id, req.body),
    myClaim: (req) => s.myClaim(req.params.id, req.user.id),
    draw: (req) => s.draw(req.params.id, req.user.id),
  };
}
