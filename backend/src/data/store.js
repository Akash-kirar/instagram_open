export const user = {
  id: 'akash',
  name: 'Akash Kirar',
  handle: '@akashkirar',
  avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=85',
};

export const posts = [
  {
    id: 'peak-sunset',
    author: user,
    location: 'Bengaluru, India',
    createdAt: '2 hours ago',
    caption: 'A peaceful evening in the mountains 🏔️ Nature always gives the best reset. 💙',
    image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=90',
    tags: ['Travel', 'Mountains', 'Sunset', 'Nature'],
    likes: 1842,
    comments: 243,
    isLiked: false,
    isSaved: false,
    commentList: [
      {
        id: 'c1',
        name: 'Priya Sharma',
        text: 'Absolutely stunning! 😍',
        time: '1h ago',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=80&q=80',
      },
      {
        id: 'c2',
        name: 'Rohit Verma',
        text: 'The colors are just magical. Which place is this?',
        time: '55m ago',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=80&q=80',
      },
    ],
  },
  {
    id: 'lake',
    author: {
      name: 'Nisha Kapoor',
      handle: '@nishakapoor',
      avatar: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=80',
    },
    location: 'Lake Louise, Canada',
    createdAt: '5 hours ago',
    caption: 'Found a little corner of calm today. ✨',
    image: 'https://images.unsplash.com/photo-1439853949127-fa647821eba0?auto=format&fit=crop&w=1400&q=90',
    tags: ['Travel', 'Lake'],
    likes: 768,
    comments: 51,
    isLiked: false,
    isSaved: false,
    commentList: [],
  },
];
