import prisma from '../../utils/db.mjs';
import { AppError } from '../../utils/AppError.js';
import { invalidate } from '../../utils/sockets.js';

/**
 * Studio › Streaming › Cast & Crew (client docs/12): the saved list of people
 * the Studio credits, so a title's credits are picked rather than retyped.
 * Studio only, never public. A title's credits are { name, role } copies, so
 * renaming or removing someone here leaves every title as it was.
 */

const toPerson = (p) => ({ id: p.id, name: p.name, kind: p.kind, roles: p.roles ?? [] });
const keyOf = (name) => name.toLowerCase();
const taken = (name) => new AppError(`${name} is already on the list.`, 409, { code: 'name_taken', details: { fieldErrors: { name: [`${name} is already on the list.`] } } });
const notFound = () => new AppError('That person is no longer on the list.', 404);

const changed = () => invalidate('admin', ['admin', 'people']);

// Two saves of the same name at once: the unique index refuses the second.
const saving = async (name, write) => {
    try {
        return await write();
    } catch (error) {
        if (error.code === 'P2002') throw taken(name);
        throw error;
    }
};

/** Everyone, by name. */
export const listPeople = async () => (await prisma.streamPerson.findMany()).map(toPerson).sort((a, b) => a.name.localeCompare(b.name));

export const createPerson = async ({ name, kind, roles }) => {
    if (await prisma.streamPerson.findUnique({ where: { nameKey: keyOf(name) } })) throw taken(name);
    const row = await saving(name, () => prisma.streamPerson.create({ data: { name, nameKey: keyOf(name), kind, roles } }));
    changed();
    return toPerson(row);
};

export const updatePerson = async (id, patch) => {
    const current = await prisma.streamPerson.findUnique({ where: { id } });
    if (!current) throw notFound();
    const data = { ...patch };
    if (patch.name !== undefined) {
        const other = await prisma.streamPerson.findUnique({ where: { nameKey: keyOf(patch.name) } });
        if (other && other.id !== id) throw taken(patch.name);
        data.nameKey = keyOf(patch.name);
    }
    const row = await saving(patch.name, () => prisma.streamPerson.update({ where: { id }, data }));
    changed();
    return toPerson(row);
};

/** Off the list only: titles that credit them keep their credits. Already gone: nothing to do. */
export const deletePerson = async (id) => {
    const { count } = await prisma.streamPerson.deleteMany({ where: { id } });
    if (count) changed();
};
