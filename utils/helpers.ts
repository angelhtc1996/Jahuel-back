import "dotenv/config";

export const isProduction = (): boolean => {
  return process.env.NODE_ENV === "production";
};
