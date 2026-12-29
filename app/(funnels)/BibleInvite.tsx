import { launchNow } from "@/app/free/bible/launch";
import { invitationFor, invitePath, qualifies } from "@/lib/bibleInvites";
import { canBuy, episodeAt, formatDay, opensAt } from "@/lib/bibleSeries";
import type { Order } from "@/lib/orders";
import { noteSale } from "@/lib/sales";
import s from "./BibleInvite.module.css";

type Props = { from: string; order: Order | null } | { account: string };

// Always below the downloads. Some thank-you pages persist their orders with
// after(), so the first render may beat the webhook. noteSale is idempotent.
export async function BibleInvite(props: Props) {
  const account = "account" in props;
  if (!account && (!props.order || !qualifies(props.order, props.from))) return null;
  const email = account ? props.account : props.order!.email!;
  let access = await invitationFor(email).catch(() => null);
  if (!account && !access) {
    await noteSale(props.order, props.from);
    access = await invitationFor(email).catch(() => null);
  }
  if (!access) return null;
  const { series, id } = access;
  const now = launchNow();
  const open = canBuy(series, now);
  const lesson = episodeAt(series, now);
  const href = invitePath(id, open ? "/midi-drums-bible" : "/free/bible/" + lesson, account ? "account" : "thankyou");
  return (
    <section className={s.card} data-clarity-mask="True">
      <img src="/funnels/midi-drums-bible/v3/box-glass-640.webp?v=2" alt="" width={148} height={191} loading="lazy" />
      <div>
        <span>MIDI DRUMS BIBLE · Your invitation</span>
        <h2>{open ? "Your launch week is here." : ["", "Why your beats stay loops", "From intro to outro", "Find drums for your loop"][lesson]}</h2>
        <p>{open
          ? "Get 1,920 full drum tracks in 48 styles and six bonuses. Your invite closes at the end of " + formatDay(series.close - 1) + ", New York time."
          : (lesson === 1 ? "You’re just in time for the launch. " : "") + "Watch the series before the pack opens on " + formatDay(opensAt(series)) + " at " + (series.listed ? "11 AM" : "noon") + " New York time."}</p>
        <a href={href} rel="noreferrer">{open ? "Get the MIDI DRUMS BIBLE" : "Watch video " + lesson}</a>
      </div>
    </section>
  );
}
