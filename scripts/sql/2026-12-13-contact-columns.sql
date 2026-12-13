-- Lista e mesazheve: kolonat e reja (Telefoni, Kontakto) dalin vetëm nëse s'ka preferencë të ruajtur. Pa ndryshim skeme.
DELETE FROM "payload_preferences" WHERE "key" = 'collection-contact-messages';
