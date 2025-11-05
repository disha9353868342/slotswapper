import { PrismaClient, EventStatus } from "@prisma/client";
const prisma = new PrismaClient();

// create event
export const createEvent = async (req, res) => {
  try {
    const { title, startTime, endTime } = req.body;
    const userId = req.user.userId;
    if (!title || !startTime || !endTime) return res.status(400).json({ error: "Missing fields" });

    const ev = await prisma.event.create({
      data: {
        title,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        ownerId: userId,
        status: "BUSY"
      }
    });
    res.status(201).json(ev);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// list my events
export const listMyEvents = async (req, res) => {
  try {
    const userId = req.user.userId;
    const events = await prisma.event.findMany({ where: { ownerId: userId }, orderBy: { startTime: "asc" }});
    res.json(events);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// update event (title, time, status)
export const updateEvent = async (req, res) => {
  try {
    const userId = req.user.userId;
    const id = Number(req.params.id);
    const payload = req.body;

    const ev = await prisma.event.findUnique({ where: { id }});
    if (!ev || ev.ownerId !== userId) return res.status(403).json({ error: "Forbidden" });

    const updated = await prisma.event.update({
      where: { id },
      data: {
        title: payload.title ?? ev.title,
        startTime: payload.startTime ? new Date(payload.startTime) : ev.startTime,
        endTime: payload.endTime ? new Date(payload.endTime) : ev.endTime,
        status: payload.status ?? ev.status
      }
    });
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// delete event
export const deleteEvent = async (req, res) => {
  try {
    const userId = req.user.userId;
    const id = Number(req.params.id);
    const ev = await prisma.event.findUnique({ where: { id }});
    if (!ev || ev.ownerId !== userId) return res.status(403).json({ error: "Forbidden" });

    await prisma.event.delete({ where: { id }});
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};
