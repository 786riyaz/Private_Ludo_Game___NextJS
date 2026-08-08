import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "../lib/auth.js";

export default function Home() {
  const user = cookies().get(SESSION_COOKIE)?.value;
  redirect(user ? "/room" : "/login");
}
