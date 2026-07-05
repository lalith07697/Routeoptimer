import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { Role, type Role as RoleType } from "../constants.js";
import { HttpError } from "../utils/httpError.js";

export async function registerUser(input: { name: string; email: string; password: string; role?: RoleType }) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new HttpError(409, "Email is already registered");

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email.toLowerCase(),
      password: await bcrypt.hash(input.password, 12),
      role: input.role ?? Role.customer
    }
  });

  if (user.role === Role.rider) {
    await prisma.rider.create({
      data: {
        userId: user.id,
        currentLatitude: env.WAREHOUSE_LATITUDE,
        currentLongitude: env.WAREHOUSE_LONGITUDE
      }
    });
  }

  if (user.role === Role.customer) {
    await prisma.customer.create({ data: { userId: user.id } });
  }

  return toAuthResponse(user);
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
  if (!user || !(await bcrypt.compare(input.password, user.password))) {
    throw new HttpError(401, "Invalid email or password");
  }

  return toAuthResponse(user);
}

function toAuthResponse(user: { id: string; name: string; email: string; role: string }) {
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, env.JWT_SECRET, { expiresIn: "8h" });
  return {
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  };
}
