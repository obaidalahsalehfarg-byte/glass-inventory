import { prisma } from "./prisma";

export async function logAudit(params: {
  action: string;
  entity: string;
  entityId?: string;
  before?: any;
  after?: any;
  note?: string;
  userId?: string;
}) {
  await prisma.auditLog.create({
    data: {
      action: params.action,
      entity: params.entity,
      entityId: params.entityId,
      before: params.before ? JSON.stringify(params.before) : null,
      after: params.after ? JSON.stringify(params.after) : null,
      note: params.note,
      userId: params.userId,
    },
  });
}

export async function logStockMovement(params: {
  glassItemId: string;
  type: string;
  quantity: number;
  reference?: string;
  note?: string;
}) {
  await prisma.stockMovement.create({
    data: {
      glassItemId: params.glassItemId,
      type: params.type,
      quantity: params.quantity,
      reference: params.reference,
      note: params.note,
    },
  });
}
