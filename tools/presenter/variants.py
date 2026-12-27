"""Looks for Doutor Perguntas: one preset = one man (hair, face furniture, clothes, build, palette).

`character.py` reads the active preset for geometry, `build.py` for materials and proportions.
`classic` is the reference look and must keep producing the committed GLB byte for byte.

A colour is a hex string, or (hex, roughness, metalness, alpha) to change the finish too;
a material that only some looks use (Brow, Lash, Gold) needs the full tuple.
"""

CLASSIC = dict(
    title='Classic',
    colors={},
    # hair: quiff | shaggy | afro; `quiff` shapes the swept locks
    hair='quiff', quiff=dict(rise=0.0, forward=0.0, lean=1.0, curl=True, blend=0.022, locks=None), sideburn=1.645,
    moustache='horseshoe', chops=False, brow=1.0, brow_material='Hair', lash_material='Hair',
    glasses='aviator',
    neck='tie',        # tie | bow | cravat | medallion | none
    collar='wings',    # wings | short | none
    stand='closed',    # closed | open | turtle
    shirt='plain',     # plain | knit | ruffle | open
    belly=0.0, flare=0.176,
    build=None,        # dict(legs=, torso=, slim=): stretches the finished character
)


def look(**changes):
    out = dict(CLASSIC, **changes)
    out['quiff'] = dict(CLASSIC['quiff'], **changes.get('quiff', {}))
    return out


VARIANTS = {
    'classic': CLASSIC,

    # same man, autumn wardrobe
    'orange': look(
        title='Orange',
        colors=dict(Suit='#e4572e', Lapel='#b8401d', Trousers='#b8401d', Tie='#4a2a1a', Hair='#2e1a10', Moustache='#2e1a10',
                    Lens=('#f29a0c', 0.15, 0, 0.5), Rim=('#2a1a12', 0.35, 0.1, 1), Shoes='#f6ecd4', Sole='#4a2a1a')),

    # lounge singer: powder-blue tuxedo, bow tie, ruffles, black pompadour, pencil moustache
    'crooner': look(
        title='Crooner',
        colors=dict(Suit='#9fd0e3', Lapel=('#2b4a6f', 0.35, 0, 1), Trousers='#8cc3d8', Shirt='#fffaf0', Tie=('#7a1f2e', 0.45, 0, 1),
                    PocketSquare='#7a1f2e', Button=('#1c1a22', 0.3, 0, 1), Hair=('#17120f', 0.3, 0, 1), Moustache='#17120f',
                    Lens=('#ff7fa8', 0.15, 0, 0.42), Shoes=('#1c1a22', 0.2, 0, 1), Sole='#0e0d10'),
        quiff=dict(rise=0.085, forward=-0.03, lean=0.0, curl=False, blend=0.06,
                   locks=((-0.275, -0.10), (-0.168, -0.01), (-0.057, 0.04), (0.057, 0.04), (0.168, -0.01), (0.275, -0.10))),
        sideburn=1.80, moustache='pencil', brow=0.85, neck='bow', collar='short', shirt='ruffle'),

    # folk-rock: mustard blazer, turtleneck, collar-length sandy hair, walrus moustache into mutton chops
    'shaggy': look(
        title='Shaggy',
        colors=dict(Suit='#dba32c', Lapel='#b8841c', Trousers='#3f2a20', Shirt='#7a3e22', PocketSquare='#e4572e',
                    Button='#7a3e22', Hair=('#a8703a', 0.6, 0, 1), Moustache='#9a6532', Lens=('#5fae5a', 0.15, 0, 0.42),
                    Rim=('#f6ecd4', 0.4, 0, 1), Shoes='#c98a4b', Sole='#3f2a20'),
        hair='shaggy', sideburn=1.70, moustache='walrus', chops=True, brow=1.15, glasses='tv',
        neck='none', collar='none', stand='turtle', shirt='knit'),

    # elder statesman: silver hair, handlebar moustache, burgundy velvet, cravat, heavy black frames
    'silver': look(
        title='Silver',
        colors=dict(Suit=('#7a1f2e', 1.0, 0, 1), Lapel=('#55121f', 0.55, 0, 1), Trousers='#2b2226', Shirt='#f6ecd4',
                    Tie=('#e0a83a', 0.5, 0, 1), PocketSquare='#e0a83a', Hair=('#c9cdd2', 0.45, 0, 1), Moustache='#d5d8dc',
                    Brow=('#9a9ea6', 0.55, 0, 1), Lash=('#3a3236', 0.55, 0, 1), Lens=('#cfe8f0', 0.1, 0, 0.14),
                    Rim=('#17151a', 0.3, 0, 1), Shoes=('#2b2226', 0.3, 0, 1), Sole='#151214', Skin='#dba078', Lid='#c98c62'),
        quiff=dict(rise=-0.045, lean=1.7, curl=False, blend=0.03), moustache='handlebar', brow=1.3,
        brow_material='Brow', lash_material='Lash', glasses='square', neck='cravat', belly=0.05),

    # dance floor: cream suit, open orange collar, medallion, afro, taller and leaner
    'disco': look(
        title='Disco',
        colors=dict(Suit='#f3e6c4', Lapel='#e0cfa2', Trousers='#eadbb4', Shirt='#e4572e', PocketSquare='#e4572e',
                    Hair=('#1f1512', 0.75, 0, 1), Moustache='#1f1512', Skin='#8a5a3a', Lid='#7a4c30', Iris='#3d2212',
                    Lens=('#ff5fa2', 0.15, 0, 0.45), Shoes=('#7a3e22', 0.35, 0, 1), Sole='#3a2015',
                    Gold=('#f2b134', 0.3, 0.6, 1)),
        hair='afro', moustache='chevron', glasses='round', neck='medallion', stand='open', shirt='open', flare=0.198,
        build=dict(legs=1.13, torso=1.035, slim=0.95)),
}
