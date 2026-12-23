import { randomInt } from "node:crypto";

// 헷갈리는 글자(0 o 1 l i)를 뺀 31자. 10자리면 약 820조 가지라 주소를 차례로 넣어 보며 찾기 어렵다.
const ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
const LENGTH = 10;

export const createPublicId = () =>
  Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export const isPublicId = (value: string) => /^[2-9a-hjkmnp-z]{10}$/.test(value);
