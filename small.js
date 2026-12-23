/* Small copies of the photos (images/small/NAME.webp), used where a photo is shown small, mostly on phones.
   The code after each name is the web host's fingerprint of the big photo the small copy was made from. site.js compares them:
   if you upload a new photo with the same name, the fingerprint changes and the new photo is shown, never the old small copy.
   New small copies are only for speed: ask for them when many photos have changed.
   'same-upload' = no check. If you replace one of those photos, delete its line here. */
window.OT_SMALL = {
 "aerial-1": "dfddaf2a52dc6a01e7e4b6ebb69164e2",
 "aerial-2": "eba45d9d8dc13a5a4b7795787045fec4",
 "aerial-3": "21d3f59d9d5bdad6342d096e66bfeaf9",
 "aerial-4": "7a88684eafcb512d007c7cc030af5871",
 "aerial-5": "1d6727ccd88da4fa65726548b7f242dc",
 "aerial-6": "c63c819e14ccd044fc5c6a9c7676b52a",
 "event-1-crowd-wide": "same-upload",
 "event-1-more-2": "same-upload",
 "event-1-more-3": "same-upload",
 "event-1-more-4": "same-upload",
 "event-1-stage-wide": "same-upload",
 "event-1-photo-1": "32770074041e8527effebcd11179bcb2",
 "event-1-photo-2": "21424ed8136585d75e28c3c20c5c7156",
 "event-1-photo-3": "same-upload",
 "event-1-wide": "same-upload",
 "event-2-photo-1": "e89937ad80f9b657a9eb0d0a1cf8d1e9",
 "event-2-photo-2": "225dbd7fac51ce766e1ab2d5130ce320",
 "event-2-photo-3": "d55843e5aea558d914c2f501435eb023",
 "event-2-wide": "52956491b44ae50aae8e0e7b3c58a25d",
 "event-3-photo-1": "a411bbe63a39df505925b599fcb170ba",
 "event-3-photo-2": "b93a7372bec04c33080df0be56ac2eca",
 "event-3-photo-3": "88b3b2cf02d9fe7228db7ba0f655a729",
 "event-3-wide": "b750ae89cc2ed26e8a1ad1bb1ed4cceb",
 "photography": "same-upload",
 "portrait-1": "767339ee7ba1b49b9450fdbeb87560e0",
 "portrait-2": "006b60d765c0c303d565d1cfe5c82335",
 "portrait-3": "a1d2eaa3b5b21358fd254ddcb7d510b2",
 "portrait-4": "4be4a62ebf492fa32c54d560ff70500d",
 "portrait-5": "021ea3255ef4ae30986d39d16bbe1b83",
 "portrait-6": "6186aec4fe7977dfa16b48c91067b0f6"
};

/* Photos that open as a different, uncropped picture: images/NAME-full.webp. Upload the file, then add its name here.
   Change the number when you replace the file, so nobody sees an old copy. */
window.OT_FULL = { "event-1-photo-3": 2 };
