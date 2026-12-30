"""Small made-up transcripts, and the real start of HBB."""

from app.science.transcript import TranscriptModel

# ATG GAA CTT CTT TGG TAA: Met Glu Leu Leu Trp stop
CODING = "ATGGAACTTCTTTGGTAA"

# Two exons with an intron in between. Two letters before the coding part and two after it.
#   exon 1: 101-110 = GG ATGGAACT   intron: 111-130   exon 2: 131-142 = TCTTTGGTAA CC
FORWARD = TranscriptModel(
    name="NM_1.1",
    chromosome="1",
    strand=1,
    exons=((101, 110), (131, 142)),
    coding_start=103,
    coding_end=140,
    coding_sequence=CODING,
)

# The same transcript, read on the other strand.
REVERSE = TranscriptModel(
    name="NM_2.1",
    chromosome="1",
    strand=-1,
    exons=((233, 242), (201, 212)),
    coding_start=203,
    coding_end=240,
    coding_sequence=CODING,
)

NON_CODING = TranscriptModel(name="NR_1.1", chromosome="1", strand=1, exons=((101, 110),))

# The real HBB transcript NM_000518.5 (MANE v1.5), read on the reverse strand.
HBB = TranscriptModel(
    name="NM_000518.5",
    chromosome="11",
    strand=-1,
    exons=((5226930, 5227071), (5226577, 5226799), (5225464, 5225726)),
    coding_start=5225598,
    coding_end=5227021,
    coding_sequence=(
        "ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTGGATGAAGTTGGTGGTGAGGCCCTGGGCAGG"
        "CTGCTGGTGGTCTACCCTTGGACCCAGAGGTTCTTTGAGTCCTTTGGGGATCTGTCCACTCCTGATGCTGTTATGGGCAACCCTAAGGTGAAG"
        "GCTCATGGCAAGAAAGTGCTCGGTGCCTTTAGTGATGGCCTGGCTCACCTGGACAACCTCAAGGGCACCTTTGCCACACTGAGTGAGCTGCAC"
        "TGTGACAAGCTGCACGTGGATCCTGAGAACTTCAGGCTCCTGGGCAACGTGCTGGTCTGTGTGCTGGCCCATCACTTTGGCAAAGAATTCACC"
        "CCACCAGTGCAGGCTGCCTATCAGAAAGTGGTGGCTGGTGTGGCTAATGCCCTGGCCCACAAGTATCACTAA"
    ),
)
