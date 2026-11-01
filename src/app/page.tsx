import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export default async function Home() {
  const cookieStore = await cookies();
  redirect(cookieStore.has("admin_token") ? "/all-orders" : "/login");
}
