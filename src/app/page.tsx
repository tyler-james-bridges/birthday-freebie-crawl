import { connection } from "next/server";
import { CrawlApp } from "@/components/CrawlApp";
import { currentDay } from "@/lib/birthday";

export default async function Home() {
  await connection();
  return <CrawlApp initialDay={currentDay()} />;
}
