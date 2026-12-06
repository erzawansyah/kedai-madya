import content from "../../../seed/content.json";

/** "Sehari di Madya" strip: static editorial data from seed/content.json (not a CMS entity). */
export type DayStop = { time: string; title: string; photo: string; text: string };
export const DAY: DayStop[] = (content as { day: DayStop[] }).day;
