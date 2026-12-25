import type { Purchase } from "@/lib/account";
import { SIGN, isCurrency, listOf } from "@/lib/geo";
import type { GiftCard } from "@/lib/gift";
import { GIFT_CENTS } from "@/lib/giftMath";
import type { CardActivity } from "./bible-credit";
import s from "./bible-order.module.css";

type OrderLink = Purchase["files"][number];
const shelves = [
  ["vault", "The Vault"],
  ["previews", "MP3 previews"],
] as const;

function Arrow({ download = false }: { download?: boolean }) {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={download ? "M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4" : "M3 10h14m-6-6 6 6-6 6"} />
    </svg>
  );
}

function ShopCard({ gift, activity, currency }: { gift: GiftCard; activity?: CardActivity; currency: Purchase["currency"] }) {
  const unit = isCurrency(currency) ? listOf(currency) : null;
  const cash = (cents: number) => (unit ? SIGN[unit] : "") + (cents / 100).toFixed(cents % 100 ? 2 : 0);
  const left = activity && !activity.held ? Math.max(0, gift.amountCents - activity.used) : null;
  let title = "Shop gift card";
  let note = "Open your cart to check the balance.";
  if (activity?.held) {
    note = "A checkout may still be using this code. Check the balance in your cart.";
  } else if (left === 0) {
    title = "Gift card used";
    note = "You’ve used the full " + cash(gift.amountCents) + " in the shop.";
  } else if (left === gift.amountCents) {
    title = cash(left) + " shop gift card";
    note = "Use your code on shop packs marked “Add to cart”. Any unused credit stays on the card.";
  } else if (left !== null) {
    title = cash(left) + " left on your gift card";
    note = "Use the remaining credit on shop packs marked “Add to cart”.";
  }
  return (
    <div className={s.gift} data-clarity-mask="True" data-spent={left === 0 || undefined}>
      {unit && left === GIFT_CENTS && gift.amountCents === GIFT_CENTS && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={`/funnels/midi-drums-bible/v3/gift-${unit}-240.webp`} alt="" width="90" height="68" loading="lazy" decoding="async" />
      )}
      <div>
        <h3>{title}</h3>
        <strong>{gift.code}</strong>
        <p>{note}</p>
      </div>
      {left !== 0 && (
        <a href={`/shop/cart?gift=${encodeURIComponent(gift.code)}`}>
          {left === null ? "Check balance" : "Use gift card"} <Arrow />
        </a>
      )}
    </div>
  );
}

// Only render links already issued for this order. A historical add-on must not
// disappear when the active checkout replaces it with a different product.
export function BibleOrder({ purchase, bought, gift, activity }: { purchase: Purchase; bought?: string; gift?: GiftCard; activity?: CardActivity }) {
  const { files, name, currency } = purchase;
  const oracle = files.find(f => f.key === "oracle");
  const pack = files.find(f => f.key === "pack");
  const groups: Record<(typeof shelves)[number][0], OrderLink[]> = { vault: [], previews: [] };
  const extras: OrderLink[] = [];
  const bonuses: OrderLink[] = [];
  for (const f of files) {
    if (f === oracle || f === pack) continue;
    if (f.key.startsWith("vault-")) groups.vault.push(f);
    else if (f.key.startsWith("previews-")) groups.previews.push(f);
    else if (["psalms", "swing", "exodus", "revelation"].includes(f.key)) bonuses.push(f);
    else extras.push(f);
  }
  function link(f: OrderLink) {
    const ship = f.key === "box-address";
    const text = ship ? "Enter the shipping address for your Collector Box" : f.label;
    return (
      <a key={f.key} className={s.row} href={f.href}>
        <Arrow download={!ship} />
        <span>{!ship && <span className={s.sr}>Download </span>}{text}</span>
      </a>
    );
  }
  return (
    <li className={s.order}>
      <div className={s.head}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/funnels/midi-drums-bible/v3/box-glass-360.webp" width="112" height="112" loading="lazy" decoding="async" alt="" />
        <div>
          <h2>{name}</h2>
          {bought && <p className={s.date}>{bought}</p>}
          {pack && <p className={s.hint}>Start with Trap 01 at 154 BPM. Pair it with the matching chords in PSALMS.</p>}
        </div>
      </div>
      <div className={s.start}>
        {oracle && <a href={oracle.href}>Open ORACLE <Arrow /></a>}
        {pack && <a className={s.primary} href={pack.href}><Arrow download /> Download the MIDI pack</a>}
      </div>
      {bonuses.length > 0 && <div className={s.library}>
        <details open>
          <summary>Included MIDI packs</summary>
          {bonuses.map(link)}
        </details>
      </div>}
      {extras.length > 0 && <div className={s.extras}>{extras.map(link)}</div>}
      {gift && <ShopCard gift={gift} activity={activity} currency={currency} />}
      <div className={s.library}>
        {shelves.map(([id, title]) => groups[id].length > 0 && (
          <details key={id}>
            <summary>{title}</summary>
            {groups[id].map(link)}
          </details>
        ))}
      </div>
    </li>
  );
}
