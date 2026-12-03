/** Addan baş harfler (en çok üç); ad yoksa "O" (ORBIT). */
export const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map(word => word[0])
    .join("")
    .slice(0, 3) || "O";
