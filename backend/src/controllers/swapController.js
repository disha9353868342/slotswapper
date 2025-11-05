import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

// GET /api/swappable-slots
export const getSwappableSlots = async (req, res) => {
  try {
    const userId = req.user.userId;
    const slots = await prisma.event.findMany({
      where: { status: "SWAPPABLE", NOT: { ownerId: userId } },
      include: { owner: { select: { id: true, name: true, email: true } } },
      orderBy: { startTime: "asc" }
    });
    res.json(slots);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// POST /api/swap-request
export const createSwapRequest = async (req, res) => {
  try {
    const userId = req.user.userId;
    const { mySlotId, theirSlotId } = req.body;

    const mySlot = await prisma.event.findUnique({ where: { id: Number(mySlotId) }});
    const theirSlot = await prisma.event.findUnique({ where: { id: Number(theirSlotId) }});

    if (!mySlot || !theirSlot) return res.status(404).json({ error: "Slot not found" });
    if (mySlot.ownerId !== userId) return res.status(403).json({ error: "You don't own mySlot" });
    if (mySlot.status !== "SWAPPABLE" || theirSlot.status !== "SWAPPABLE") {
      return res.status(400).json({ error: "Both slots must be SWAPPABLE" });
    }
    if (theirSlot.ownerId === userId) return res.status(400).json({ error: "Cannot request your own slot" });

    const result = await prisma.$transaction(async (tx) => {
      const sr = await tx.swapRequest.create({
        data: {
          senderId: userId,
          receiverId: theirSlot.ownerId,
          myEventId: mySlot.id,
          theirEventId: theirSlot.id,
          status: "PENDING"
        }
      });
      await tx.event.updateMany({
        where: { id: { in: [mySlot.id, theirSlot.id] } },
        data: { status: "SWAP_PENDING" }
      });
      return sr;
    });

    res.status(201).json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// POST /api/swap-response/:requestId
export const respondToSwap = async (req, res) => {
  try {
    const userId = req.user.userId;
    const requestId = Number(req.params.requestId);
    const { accept } = req.body;

    const swapReq = await prisma.swapRequest.findUnique({ where: { id: requestId }});
    if (!swapReq) return res.status(404).json({ error: "Swap request not found" });
    if (swapReq.receiverId !== userId) return res.status(403).json({ error: "Not authorized" });
    if (swapReq.status !== "PENDING") return res.status(400).json({ error: "Request already handled" });

    if (!accept) {
      await prisma.$transaction(async (tx) => {
        await tx.swapRequest.update({ where: { id: requestId }, data: { status: "REJECTED" }});
        await tx.event.updateMany({
          where: { id: { in: [swapReq.myEventId, swapReq.theirEventId] } },
          data: { status: "SWAPPABLE" }
        });
      });
      return res.json({ status: "rejected" });
    } else {
      const result = await prisma.$transaction(async (tx) => {
        const myEvent = await tx.event.update({
          where: { id: swapReq.myEventId },
          data: { ownerId: swapReq.receiverId, status: "BUSY" }
        });
        const theirEvent = await tx.event.update({
          where: { id: swapReq.theirEventId },
          data: { ownerId: swapReq.senderId, status: "BUSY" }
        });
        const sr = await tx.swapRequest.update({ where: { id: requestId }, data: { status: "ACCEPTED" }});
        return { sr, myEvent, theirEvent };
      });
      return res.json(result);
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// GET /api/swap-requests?type=incoming|outgoing
export const listRequests = async (req, res) => {
  try {
    const uid = req.user.userId;
    const type = req.query.type === "incoming" ? "incoming" : "outgoing";
    const where = type === "incoming" ? { receiverId: uid } : { senderId: uid };

    const reqs = await prisma.swapRequest.findMany({
      where,
      include: {
        // include event details for UI
        myEvent: true,
        theirEvent: true,
        sender: { select: { id: true, name: true } },
        receiver: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: "desc" }
    });
    res.json(reqs);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};
