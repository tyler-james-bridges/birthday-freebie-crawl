import { connection } from "next/server";
import { CrawlApp } from "@/components/CrawlApp";
import { currentDay } from "@/lib/birthday";
import { firstQueryValue } from "@/lib/crawl-query";

export default async function Home({ searchParams }: PageProps<"/">) {
  await connection();
  const query = await searchParams;
  return (
    <CrawlApp
      initialDay={currentDay()}
      initialQuery={{
        birthday: firstQueryValue(query.birthday),
        city: firstQueryValue(query.city),
        members: firstQueryValue(query.members),
      }}
    />
  );
}
